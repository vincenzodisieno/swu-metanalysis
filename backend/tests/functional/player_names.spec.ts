import ace from '@adonisjs/core/services/ace'
import { test } from '@japa/runner'
import HidePlayer from '../../commands/hide_player.js'
import Entry from '#models/entry'
import Follow from '#models/follow'
import Player from '#models/player'
import PlayerJoin from '#models/player_join'
import User from '#models/user'
import { hidePlayer } from '#managers/hidden_players'
import { joinPlayers, splitPlayer, survivorOf } from '#managers/player_joins'
import PlayerNames, { inTransaction, joinSameAccounts } from '#managers/player_names'
import type { NamedRow } from '#managers/player_renames'
import type { ScrapedTournamentData } from '#managers/scraper_manager'
import TournamentManager from '#managers/tournament_manager'

const OLD = 'Test ippoazzurro'
const NEW = 'Test SQT_ippoazzurro'
const RIVAL = 'Test Rival'

const numberOf = (number: number) => 990_000 + number
const linkOf = (number: number) => `https://melee.gg/Tournament/View/${numberOf(number)}`
const deckOf = (number: number, name: string) =>
  `https://melee.gg/Decklist/View/${number}-${name.replace(/\W/g, '')}`

/** A tournament of two, that whoever is asked about won. */
function event(
  number: number,
  winner: string,
  { deck = winner, link = linkOf(number) } = {}
): ScrapedTournamentData {
  const seat = (name: string) => ({ name, leader: 'Sabine Wren', base: 'Echo Base' })
  const standing = (rank: number, playerName: string, list: string) => ({
    rank,
    playerName,
    username: playerName,
    leader: 'Sabine Wren',
    base: 'Echo Base',
    decklistUrl: deckOf(number, list),
  })
  return {
    tournament: {
      type: 'Planetary Qualifier',
      players: 2,
      set: 'ASH',
      date: `2026-06-0${number}`,
      location: 'Test',
      country: 'Italy',
      structure: '1 Round Swiss',
      meleeLink: link,
      format: 'Premier',
    },
    leaderboard: [standing(1, winner, deck), standing(2, RIVAL, RIVAL)],
    rounds: [
      {
        roundName: 'Round 1',
        matches: [{ player1: seat(winner), player2: seat(RIVAL), winner, score: [2, 0, 0] }],
      },
    ],
  } as unknown as ScrapedTournamentData
}

const imported = (data: ScrapedTournamentData) =>
  inTransaction(() => new TournamentManager().import(data))
const named = (name: string) => Player.findBy('name', name)
const joined = (former: Player, current: Player) =>
  inTransaction(() => joinPlayers(former, current))

async function tournamentsOf(player: Player | null): Promise<number> {
  const entries = await Entry.query().where('player_id', player!.id)
  return entries.length
}

/** Melee, where whoever is called OLD here goes by NEW on every tournament. */
function melee({ account = [1, 2, 3], record = '1-0-0', list = OLD } = {}) {
  const asked: string[] = []
  return {
    asked,
    async standingsNow(link: string): Promise<NamedRow[]> {
      asked.push(link)
      const number = Number(/\d(?=#?$)/.exec(link)![0])
      const line = { username: null, record }
      return [
        { ...line, name: NEW, rank: 1, decklistIds: [deckOf(number, list).split('/').at(-1)!] },
        { ...line, name: RIVAL, rank: 2, decklistIds: [], record: '0-1-0' },
      ]
    },
    async eventsOf(username: string) {
      asked.push(username)
      return new Set(username === NEW ? account.map(numberOf) : [])
    },
  }
}

test.group('Players who change name', () => {
  test('a new name is found on an old tournament, and stays one player', async ({ assert }) => {
    await imported(event(1, OLD))
    await imported(event(2, OLD))
    const before = await named(OLD)
    await imported(event(3, NEW))

    const names = new PlayerNames(melee())
    await names.check((await named(NEW))!)

    const after = await named(NEW)
    assert.equal(names.joined, 1)
    assert.equal(after!.id, before!.id)
    assert.isNotNull(after!.checkedAt)
    assert.isNull(await named(OLD))
    assert.equal(await tournamentsOf(after), 3)
  })

  test('somebody new costs one question and changes nothing', async ({ assert }) => {
    await imported(event(3, NEW))
    const source = melee({ account: [3] })

    const names = new PlayerNames(source)
    await names.check((await named(NEW))!)
    assert.equal(names.joined, 0)
    assert.deepEqual(source.asked, [NEW])
    assert.isNotNull((await named(NEW))!.checkedAt)
  })

  test('the same result is not enough when the account did not play the rest', async ({
    assert,
  }) => {
    await imported(event(1, OLD))
    await imported(event(2, OLD))
    await imported(event(4, OLD))
    await imported(event(3, NEW))

    // Rank and record of the first tournament are theirs, the list of decks is not.
    const source = melee({ account: [1, 3], list: 'somebody else' })
    const names = new PlayerNames(source)
    await names.check((await named(NEW))!)
    assert.equal(names.joined, 0)
    assert.equal(await tournamentsOf(await named(OLD)), 3)
  })

  test('a tournament is the same however its address was copied', async ({ assert }) => {
    const copied = [
      `https://www.melee.gg/Tournament/View/${numberOf(1)}`,
      `${linkOf(2)}#`,
      `https://melee.gg/tournament/view/${numberOf(3)}`,
    ]
    for (const [index, link] of copied.entries()) await imported(event(index + 1, OLD, { link }))
    await imported(event(4, NEW))

    // Nothing of the list but the result: every tournament has to be in the account's own.
    const names = new PlayerNames(melee({ account: [1, 2, 3, 4], list: 'somebody else' }))
    await names.check((await named(NEW))!)

    assert.equal(names.joined, 1)
    assert.isNull(await named(OLD))
    assert.equal(await tournamentsOf(await named(NEW)), 4)
  })

  test('reading an old tournament gives the player their name of today', async ({ assert }) => {
    const tournament = await imported(event(1, OLD))
    await tournament.merge({ namesReadAt: null }).save()
    const before = await named(OLD)

    await new PlayerNames(melee()).read(tournament)
    assert.equal((await named(NEW))!.id, before!.id)
    await tournament.refresh()
    assert.isNotNull(tournament.namesReadAt)

    // Their page has a trace of the name before, for us alone.
    const join = await PlayerJoin.query().where('player_id', before!.id).firstOrFail()
    assert.equal(join.playerWas!.name, OLD)
  })

  test('a name melee does not answer about leaves the tournament to be read', async ({
    assert,
  }) => {
    const tournament = await imported(event(1, OLD))
    await tournament.merge({ namesReadAt: null }).save()
    const silent = {
      ...melee({ list: 'somebody else' }),
      eventsOf: async () => {
        throw new Error('HTTP 500')
      },
    }

    await assert.rejects(() => new PlayerNames(silent).read(tournament))
    await tournament.refresh()
    assert.isNull(tournament.namesReadAt)
    assert.isNotNull(await named(OLD))
  })

  test('a tournament imported again under the new name stays theirs', async ({ assert }) => {
    await imported(event(1, OLD))
    const before = await named(OLD)
    await imported(event(1, NEW, { deck: OLD }))

    assert.equal((await named(NEW))!.id, before!.id)
    assert.isNull(await named(OLD))
    assert.equal(await tournamentsOf(before), 1)
  })

  test('one photo is one account, under the name of the last tournament', async ({ assert }) => {
    const photo = (version: number) =>
      `https://cdn.melee.gg/userphotos/userprofiles/00000000-1111-2222-3333-444444444444.jpg?v=${version}`
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const before = await named(OLD)
    await before!.merge({ profileImageUrl: photo(1) }).save()
    await (await named(NEW))!.merge({ profileImageUrl: photo(2) }).save()

    await inTransaction(joinSameAccounts)
    const after = await named(NEW)
    assert.equal(after!.id, before!.id)
    assert.equal(after!.profileImageUrl, photo(2))
    assert.equal(await tournamentsOf(after), 2)
  })

  test('two people at the same tournament are never one', async ({ assert }) => {
    await imported(event(1, OLD))
    assert.isNull(await joined((await named(OLD))!, (await named(RIVAL))!))
    assert.equal(await tournamentsOf(await named(OLD)), 1)
  })

  test('readers keep following them, and the old address leads to them', async ({
    client,
    assert,
  }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    const reader = (name: string) =>
      User.create({ fullName: name, email: `${name}-names@example.com`, password: 'password123' })
    const [both, one] = [await reader('both'), await reader('one')]
    await Follow.createMany([
      { userId: both.id, playerId: former.id },
      { userId: both.id, playerId: current.id },
      { userId: one.id, playerId: current.id },
    ])
    await one.merge({ playerId: current.id }).save()

    const player = (await joined(former, current))!

    const follows = await Follow.query().whereIn('user_id', [both.id, one.id])
    assert.deepEqual(
      follows.map((follow) => follow.playerId),
      [player.id, player.id]
    )
    await one.refresh()
    assert.equal(one.playerId, player.id)

    const response = await client.get(`/api/v1/players/${current.id}`)
    response.assertStatus(200)
    assert.equal(response.body().data.id, player.id)
    assert.equal(response.body().data.name, NEW)
    assert.notInclude(response.text(), OLD)
  })

  test('a join can be undone, and what came since goes with the new name', async ({ assert }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    const ids = [former.id, current.id]
    await joined(former, current)
    await imported(event(3, NEW))

    const { player, other } = await inTransaction(() => splitPlayer(ids[0]))
    assert.deepEqual([player.id, other.id], ids)
    assert.deepEqual([player.name, other.name], [OLD, NEW])
    assert.equal(await tournamentsOf(player), 1)
    assert.equal(await tournamentsOf(other), 2)
    assert.equal(await inTransaction(() => survivorOf(ids[1])), ids[1])

    // Somebody said they are two people: no later run may think otherwise.
    assert.isNull(await joined(player, other))
  })

  test('undone where the older row had the current name, too', async ({ assert }) => {
    await imported(event(2, NEW))
    await imported(event(1, OLD))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    await joined(former, current)
    assert.equal((await named(NEW))!.id, current.id)
    await imported(event(3, NEW))

    const { player, other } = await inTransaction(() => splitPlayer(current.id))
    assert.deepEqual([player.name, other.name], [NEW, OLD])
    assert.equal(await tournamentsOf(player), 2)
    assert.equal(await tournamentsOf(other), 1)
  })

  test('split after they came back under their name, all of theirs is together', async ({
    assert,
  }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    await joined(former, current)
    // The join was a mistake, so the next tournament has them under the name they always had.
    await imported(event(3, OLD))
    const stranger = (await named(OLD))!

    const { player, other } = await inTransaction(() => splitPlayer(current.id))
    assert.deepEqual([player.name, other.name], [OLD, NEW])
    assert.equal(player.id, former.id)
    assert.equal(await tournamentsOf(player), 2)
    assert.equal(await tournamentsOf(other), 1)
    assert.equal(await inTransaction(() => survivorOf(stranger.id)), former.id)
  })

  test('split when somebody at the same tournament has their name', async ({ assert }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    await joined(former, current)
    const rival = (await named(RIVAL))!
    await rival.merge({ name: OLD }).save()

    const { player, other } = await inTransaction(() => splitPlayer(former.id))
    assert.deepEqual([player.name, other.name], [`${OLD} (${former.id})`, NEW])
    assert.equal((await named(OLD))!.id, rival.id)
  })

  test('who asked not to appear stays hidden under a new name', async ({ assert }) => {
    await imported(event(1, OLD))
    const hidden = await inTransaction(async () => hidePlayer((await named(OLD))!.id))
    await imported(event(3, NEW))

    await new PlayerNames(melee({ account: [1, 3] })).check((await named(NEW))!)
    assert.isNull(await named(NEW))
    assert.equal(await tournamentsOf(hidden), 2)

    // The next tournament knows them by the name of today.
    await imported(event(4, NEW))
    assert.isNull(await named(NEW))
    assert.equal(await tournamentsOf(hidden), 3)

    const join = await PlayerJoin.query().where('player_id', hidden.id).firstOrFail()
    assert.isNull(join.playerWas)
    assert.isNull(join.joinedWas)
  })

  test('nor does the way an address was copied bring their name back', async ({ assert }) => {
    await imported(event(1, OLD, { link: `https://www.melee.gg/Tournament/view/${numberOf(1)}#` }))
    const hidden = await inTransaction(async () => hidePlayer((await named(OLD))!.id))
    await imported(event(3, NEW))

    await new PlayerNames(melee({ account: [1, 3] })).check((await named(NEW))!)
    assert.isNull(await named(NEW))
    assert.equal(await tournamentsOf(hidden), 2)
  })

  test('hiding takes the number of a page that was joined to another', async ({ assert }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const [former, current] = [(await named(OLD))!, (await named(NEW))!]
    await joined(former, current)

    const command = await ace.create(HidePlayer, [String(current.id)])
    await command.exec()

    command.assertSucceeded()
    assert.isNull(await named(NEW))
    await former.refresh()
    assert.equal(former.name, `Anonymous ${former.id}`)
  })

  test('hiding somebody forgets the names they had before', async ({ assert }) => {
    await imported(event(1, OLD))
    await imported(event(2, NEW))
    const player = (await joined((await named(OLD))!, (await named(NEW))!))!
    const join = await PlayerJoin.query().where('player_id', player.id).firstOrFail()
    assert.equal(join.playerWas!.name, OLD)

    await inTransaction(() => hidePlayer(player.id))
    await join.refresh()
    assert.isNull(join.playerWas)
    assert.isNull(join.joinedWas)
  })
})
