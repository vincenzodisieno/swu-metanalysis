import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import Entry from '#models/entry'
import Player from '#models/player'
import PlayerJoin, { type PlayerWas } from '#models/player_join'
import { fingerprintOf, forgetNamesOf, hiddenAmong } from '#managers/hidden_players'
import transactionService from '#services/transaction_service'

/**
 * Makes one player of two rows that are the same person under two names.
 *
 * The older row stays, because its address is the one people have shared, and takes the name
 * melee shows now. Gives back the player who stays, or null when the two cannot be one: they
 * sat at the same tournament, or somebody has already said they are different people.
 */
export async function joinPlayers(former: Player, current: Player): Promise<Player | null> {
  const [kept, gone] = former.id < current.id ? [former, current] : [current, former]
  if (await playedTogether(kept.id, gone.id)) return null
  if (await wereSplit(kept.id, gone.id)) return null

  return makeOne(former, current)
}

async function makeOne(former: Player, current: Player): Promise<Player> {
  const [kept, gone] = former.id < current.id ? [former, current] : [current, former]
  const hidden = Boolean(former.hiddenName || current.hiddenName)
  await remember(kept, gone, former, hidden)

  const joined = hidden ? anonymous(kept.id, current) : named(former, current)
  await moveEverything(gone.id, kept.id)
  await gone.useTransaction(transactionService.getTransaction()).delete()
  return save(kept, joined)
}

/**
 * Undoes the last join of a player: both have their name back, and what was imported since
 * goes with the name it came in under, which is the current one.
 *
 * Who followed one of the two goes on following the player who stayed: which of them they
 * meant is not written anywhere, so that nobody can read it.
 */
export async function splitPlayer(asked: number): Promise<{ player: Player; other: Player }> {
  await lockPlayers()
  const client = transactionService.getTransaction()
  const id = await survivorOf(asked)
  const player = await Player.findOrFail(id, { client })
  const last = await lastJoinOf(id)
  if (!last) throw new Exception('Nobody was joined to this player', { status: 422 })
  const { playerWas, joinedWas, joinedId } = last
  if (!playerWas || !joinedWas) {
    throw new Exception('The names of who asked not to appear are not kept', { status: 422 })
  }

  await save(player, { ...playerWas, name: numbered(playerWas.name, id) })
  const other = await Player.create(
    {
      ...joinedWas,
      name: numbered(joinedWas.name, joinedId),
      id: joinedId,
      checkedAt: DateTime.now(),
    },
    { client }
  )

  const entries = Entry.query({ client }).where('player_id', id)
  if (last.formerId === joinedId) entries.whereIn('tournament_id', last.formerTournaments)
  else entries.whereNotIn('tournament_id', last.formerTournaments)
  await entries.update({ playerId: joinedId })
  await last.merge({ undoneAt: DateTime.now() }).save()

  return {
    player: await takeBack(player, playerWas.name),
    other: await takeBack(await other.refresh(), joinedWas.name),
  }
}

/**
 * Gives somebody the name they had. Whoever goes by it now is a row an import made when it
 * no longer found them under it: without the join their tournaments would be in one place,
 * so they are put there. Only if the two sat at the same tournament are they two people,
 * and then the number of the page tells them apart.
 */
async function takeBack(player: Player, name: string): Promise<Player> {
  const holder = await holderOf(name)
  if (!holder) return save(player, { ...identityOf(player), name })
  if (await playedTogether(player.id, holder.id)) return player
  return makeOne(player, holder)
}

async function holderOf(name: string): Promise<Player | null> {
  const client = transactionService.getTransaction()
  const hidden = await hiddenAmong([name])
  const id = hidden.get(name)
  return id ? Player.findOrFail(id, { client }) : Player.findBy('name', name, { client })
}

/** Names are unique, and two rows cannot swap theirs in one step. */
const numbered = (name: string, id: number) => `${name} (${id})`

/** Where a player is now, from an address that may be of a row joined to another since. */
export async function survivorOf(id: number): Promise<number> {
  let current = id
  for (;;) {
    const later = await joins().where('joined_id', current).whereNull('undone_at').first()
    if (!later) return current
    current = later.playerId
  }
}

/**
 * One at a time, imports and joins: an import that had just found a row while a join was
 * taking it away would lose its tournament. Held until the transaction ends, and taken
 * before anything else is written, or the two would wait for each other.
 */
export async function lockPlayers(): Promise<void> {
  await transactionService.getTransaction().rawQuery('select pg_advisory_xact_lock(?)', [LOCK])
}

async function playedTogether(one: number, other: number): Promise<boolean> {
  const shared = await Entry.query()
    .useTransaction(transactionService.getTransaction())
    .whereIn('player_id', [one, other])
    .groupBy('tournament_id')
    .havingRaw('count(*) > 1')
    .select('tournament_id')
    .first()
  return shared !== null
}

async function wereSplit(kept: number, gone: number): Promise<boolean> {
  const undone = await joins()
    .where({ playerId: kept, joinedId: gone })
    .whereNotNull('undone_at')
    .first()
  return undone !== null
}

const lastJoinOf = (id: number) =>
  joins().where('player_id', id).whereNull('undone_at').orderBy('id', 'desc').first()

async function remember(
  kept: Player,
  gone: Player,
  former: Player,
  hidden: boolean
): Promise<void> {
  if (hidden) {
    await forgetNamesOf(kept.id)
    await forgetNamesOf(gone.id)
  }

  const client = transactionService.getTransaction()
  const played = await Entry.query({ client }).where('player_id', former.id).select('tournament_id')
  await PlayerJoin.create(
    {
      playerId: kept.id,
      joinedId: gone.id,
      playerWas: hidden ? null : identityOf(kept),
      joinedWas: hidden ? null : identityOf(gone),
      formerId: former.id,
      formerTournaments: played.map((entry) => entry.tournamentId),
    },
    { client }
  )
}

/** The tournaments, and the readers who follow them or said they are them. */
async function moveEverything(from: number, to: number): Promise<void> {
  const trx = transactionService.getTransaction()
  await trx.rawQuery('update entries set player_id = :to where player_id = :from', { from, to })
  await trx.rawQuery('update users set player_id = :to where player_id = :from', { from, to })
  // Who followed both keeps the one of the row that stays: the other goes with its player.
  await trx.rawQuery(
    `update follows f set player_id = :to
     where f.player_id = :from
       and not exists (select 1 from follows o where o.user_id = f.user_id and o.player_id = :to)`,
    { from, to }
  )
}

async function save(player: Player, now: PlayerWas & { hiddenName?: string }): Promise<Player> {
  player.useTransaction(transactionService.getTransaction())
  return player.merge({ ...now, checkedAt: DateTime.now() }).save()
}

const identityOf = ({ name, username, profileImageUrl }: Player): PlayerWas => ({
  name,
  username,
  profileImageUrl,
})

const named = (former: Player, current: Player): PlayerWas => ({
  ...identityOf(current),
  profileImageUrl: current.profileImageUrl ?? former.profileImageUrl,
})

/** The next tournament comes in under the current name, so that is the one to recognise. */
const anonymous = (id: number, current: Player) => ({
  name: `Anonymous ${id}`,
  username: null,
  profileImageUrl: null,
  hiddenName: current.hiddenName ?? fingerprintOf(current.name),
})

const joins = () => PlayerJoin.query().useTransaction(transactionService.getTransaction())

/** Any number, as long as nothing else in the database takes the same. */
const LOCK = 20261231
