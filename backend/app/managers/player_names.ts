import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import Tournament from '#models/tournament'
import { recordSql } from '#constants/matches'
import { hiddenAmong } from '#managers/hidden_players'
import { joinPlayers, lockPlayers, survivorOf } from '#managers/player_joins'
import {
  playedAs,
  renamedIn,
  type KnownRow,
  type NamedRow,
  type Renamed,
  type StoredEntry,
} from '#managers/player_renames'
import transactionService from '#services/transaction_service'

/** The two questions put to melee; see ScraperManager. */
export type MeleeNames = {
  standingsNow(meleeLink: string): Promise<NamedRow[]>
  /** The numbers melee gives to the tournaments of an account. */
  eventsOf(username: string): Promise<Set<number>>
}

/** How many of the tournaments a name is missing from are worth opening to find it. */
const TOURNAMENTS_TO_TRY = 4

/**
 * Keeps people one player when they change name on melee.
 *
 * An import knows players by name, so a new one arrives as somebody never seen. Melee shows
 * the new name on the tournaments played under the old one as well: opening one of those
 * again says which of our players it was. No transaction is held while melee is answering.
 */
export default class PlayerNames {
  /** How many players have been given the name they have today. */
  joined = 0

  private readonly accounts = new Map<string, Set<number>>()

  /** `onAsking` is heard at every question: a large tournament can take a quarter of an hour. */
  constructor(
    private readonly melee: MeleeNames,
    private readonly onAsking: () => void = () => {}
  ) {}

  /** Somebody who arrived with an import: have they played here before, by another name? */
  async check(player: Player): Promise<void> {
    const played = await this.eventsOf(player.username ?? player.name)

    const tried: number[] = []
    while (tried.length < TOURNAMENTS_TO_TRY) {
      // Asked again each time: who changed name twice is still missing from some of them.
      const tournament = await inTransaction(() => latestWithout(player.id, played, tried))
      if (!tournament) break
      tried.push(tournament.id)
      await this.read(tournament)
    }

    await inTransaction(() => markChecked(player.id))
  }

  /** Reads the names of a tournament again, and follows whoever has a new one. */
  async read(tournament: Tournament): Promise<void> {
    this.onAsking()
    const rows = await this.melee.standingsNow(tournament.meleeLink)
    const renamed = await inTransaction(() => renamedAt(tournament.id, rows))

    const unanswered: unknown[] = []
    for (const person of renamed) {
      try {
        await this.follow(person)
      } catch (error) {
        unanswered.push(error)
      }
    }
    // Left to be read again, with everybody else already followed.
    if (unanswered.length > 0) {
      throw new Error(`${unanswered.length} names of ${tournament.meleeLink} are left`, {
        cause: unanswered[0],
      })
    }

    await inTransaction(() => markRead(tournament.id))
  }

  private async follow(person: Renamed): Promise<void> {
    if (!(await this.isConfirmed(person))) return
    if (await inTransaction(() => takeName(person))) this.joined += 1
  }

  /**
   * The same decklist under a name nobody has here is proof enough. Otherwise everything
   * both players did must be in the list of that one account: names are not unique on
   * melee, and two people can share a rank and a record.
   */
  private async isConfirmed({ playerId, row, byDeck }: Renamed): Promise<boolean> {
    if (byDeck && row.playerId === null) return true

    const account = await this.eventsOf(row.username ?? row.name)
    const players = row.playerId === null ? [playerId] : [playerId, row.playerId]
    for (const id of players) {
      const tournaments = await inTransaction(() => tournamentsOf(id))
      if (!playedAs(account, tournaments)) return false
    }
    return true
  }

  private async eventsOf(username: string): Promise<Set<number>> {
    const known = this.accounts.get(username)
    if (known) return known

    this.onAsking()
    const events = await this.melee.eventsOf(username)
    this.accounts.set(username, events)
    return events
  }
}

/**
 * The players who are one melee account already, going by their photo: its address carries
 * the account's own number, which a new name leaves as it was. The current name is the one
 * of the last tournament played; where it is not, the next import puts it right.
 */
export async function joinSameAccounts(): Promise<number> {
  await lockPlayers()
  const accounts = await transactionService.getTransaction().rawQuery(
    `select array_agg(p.id order by p.last desc nulls last, p.id desc) as ids
     from (
       select p.id, ${ACCOUNT} as account,
              (select max(t.date) from entries e join tournaments t on t.id = e.tournament_id
               where e.player_id = p.id) as last
       from players p
       where ${ACCOUNT} is not null
     ) p
     group by p.account
     having count(*) > 1`
  )

  let joined = 0
  for (const { ids } of accounts.rows as { ids: number[] }[]) {
    const [latest, ...formers] = await inOrder(ids)
    let current = latest
    for (const former of formers) {
      const player = await joinPlayers(former, current)
      if (!player) continue
      current = player
      joined += 1
    }
  }
  return joined
}

/**
 * The last to arrive that nobody has looked up yet. With `failedBefore`, instead, one that
 * melee did not answer about before then, from the one that has waited the longest.
 */
export function nextNewName(failedBefore?: DateTime): Promise<Player | null> {
  const unchecked = Player.query()
    .useTransaction(transactionService.getTransaction())
    .whereNull('checked_at')
    .whereNull('hidden_name')

  if (failedBefore) {
    return unchecked
      .where('check_failed_at', '<', failedBefore.toSQL()!)
      .orderBy('check_failed_at')
      .first()
  }
  return unchecked.whereNull('check_failed_at').orderBy('id', 'desc').first()
}

/**
 * The largest first: two hundred tournaments hold two players in three. `failedBefore` is
 * the same as for the names.
 */
export function nextUnread(failedBefore?: DateTime): Promise<Tournament | null> {
  if (failedBefore) {
    return unread()
      .where('names_failed_at', '<', failedBefore.toSQL()!)
      .orderBy('names_failed_at')
      .first()
  }
  return unread().whereNull('names_failed_at').orderBy('players', 'desc').orderBy('id').first()
}

export const markCheckFailed = (id: number) => stamp('players', id, 'check_failed_at')
export const markReadFailed = (id: number) => stamp('tournaments', id, 'names_failed_at')

export async function countUnread(): Promise<number> {
  const [{ $extras }] = await unread().count('* as total')
  return Number($extras.total)
}

/** Who has a new name in the standings of a tournament we already have. */
export async function renamedAt(tournamentId: number, rows: NamedRow[]): Promise<Renamed[]> {
  const entries = await entriesOf(tournamentId)
  if (entries.length === 0) return []

  const idByName = await playersCalled(rows.map((row) => row.name))
  const known: KnownRow[] = rows.map((row) => ({
    ...row,
    playerId: idByName.get(row.name) ?? null,
  }))
  return renamedIn(known, entries)
}

/** Gives a player the name melee shows now, joining whoever goes by it already. */
export async function takeName({ playerId, row }: Renamed): Promise<boolean> {
  await lockPlayers()
  const client = transactionService.getTransaction()
  const former = await Player.find(playerId, { client })
  if (!former) return false

  const current = await playerNow(row)
  if (former.id === current.id) return false

  return (await joinPlayers(former, current)) !== null
}

/**
 * Who goes by that name here. When nobody does, a row made for it even though it will not
 * last: so there is one way to change name, which leaves a trace and can be undone.
 */
async function playerNow(row: NamedRow): Promise<Player> {
  const client = transactionService.getTransaction()
  const idByName = await playersCalled([row.name])
  const id = idByName.get(row.name)
  if (id) return Player.findOrFail(id, { client })

  const player = await Player.create({ name: row.name, username: row.username }, { client })
  // Read back, because the columns nobody set are undefined on a row just made, not null.
  return player.refresh()
}

async function playersCalled(names: string[]): Promise<Map<string, number>> {
  const client = transactionService.getTransaction()
  const players = await Player.query({ client }).whereIn('name', names).select('id', 'name')
  const visible = players.map((player) => [player.name, player.id] as const)
  return new Map([...visible, ...(await hiddenAmong(names))])
}

async function entriesOf(tournamentId: number): Promise<StoredEntry[]> {
  const record = recordSql('m')
  const result = await transactionService.getTransaction().rawQuery(
    `select e.player_id as "playerId", e.rank,
            substring(e.decklist_url from '[^/]+$') as "decklistId",
            concat_ws('-', ${record.wins}, ${record.losses}, ${record.draws}) as record
     from entries e
     left join matches m on m.entry_id = e.id
     where e.tournament_id = ?
     group by e.id`,
    [tournamentId]
  )
  return result.rows
}

async function tournamentsOf(playerId: number): Promise<number[]> {
  const result = await transactionService.getTransaction().rawQuery(
    `select ${NUMBER} as number from tournaments
     where id in (select tournament_id from entries where player_id = ?)`,
    [playerId]
  )
  return result.rows.map((row: { number: number | null }) => row.number)
}

/** The last tournament of an account that its player here is missing from. */
async function latestWithout(
  playerId: number,
  account: Set<number>,
  except: number[]
): Promise<Tournament | null> {
  const id = await survivorOf(playerId)
  return Tournament.query()
    .useTransaction(transactionService.getTransaction())
    .whereRaw(`${NUMBER} = any(?)`, [[...account]])
    .whereDoesntHave('entries', (entries) => entries.where('player_id', id))
    .whereNotIn('id', except)
    .orderBy('date', 'desc')
    .first()
}

const markChecked = (id: number) => stamp('players', id, 'checked_at')
const markRead = (id: number) => stamp('tournaments', id, 'names_read_at')

const stamp = (table: 'players' | 'tournaments', id: number, column: string) =>
  transactionService
    .getTransaction()
    .from(table)
    .where('id', id)
    .update({ [column]: DateTime.now().toSQL() })

const unread = () =>
  Tournament.query().useTransaction(transactionService.getTransaction()).whereNull('names_read_at')

async function inOrder(ids: number[]): Promise<Player[]> {
  const client = transactionService.getTransaction()
  const players = await Player.query({ client }).whereIn('id', ids)
  return players.sort((one, other) => ids.indexOf(one.id) - ids.indexOf(other.id))
}

/**
 * The number a tournament has on melee. Its address is written in several ways, with a
 * `www.`, a `#` at the end or a small `view`, as whoever listed it had copied it.
 */
const NUMBER = `substring(lower(melee_link) from '/tournament/view/([0-9]+)')::int`

const ACCOUNT = `substring(p.profile_image_url from 'userprofiles/([0-9a-f-]{36})')`

/** A job runs outside a request, so nothing has opened one; see transaction_service. */
export async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
  const trx = await db.transaction()
  try {
    const result = await transactionService.runWithTrx(trx, work)
    await trx.commit()
    return result
  } catch (error) {
    await trx.rollback()
    throw error
  }
}
