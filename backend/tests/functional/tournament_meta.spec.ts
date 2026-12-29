import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import { DateTime } from 'luxon'
import Entry from '#models/entry'
import Match from '#models/match'
import Player from '#models/player'
import Round from '#models/round'
import Tournament from '#models/tournament'
import type { Winner } from '#constants/matches'
import type { Format } from '#constants/tournaments'
import type { TournamentDecksReport } from '#managers/tournament_meta_manager'

const SET = 'ZZT'
const SATURDAY = '2026-06-06'
const SUNDAY = '2026-06-07'
const A_WEEK_BEFORE = '2026-05-30'
const TWO_WEEKS_LATER = '2026-06-20'

const MACE = { leaderName: 'Mace Windu', baseName: 'Vigilance' }
const HEMLOCK = { leaderName: 'Doctor Hemlock', baseName: 'Data Vault' }
const WICKET = { leaderName: 'Wicket', baseName: 'Command' }
const LATECOMER = { leaderName: 'Boba Fett', baseName: 'Cunning' }

type Deck = typeof MACE
/** How many brought each. */
type Room = [Deck, number][]

let created = 0

async function eventOn(date: string, room: Room, format: Format = 'Premier') {
  created += 1
  const tournament = await Tournament.create({
    type: 'Store Showdown',
    players: room.reduce((sum, [, brought]) => sum + brought, 0),
    set: SET,
    date: DateTime.fromISO(date),
    location: 'Testland',
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/field-${created}`,
    country: 'Testland',
    format,
  })
  const decks = room.flatMap(([deck, brought]) => Array.from({ length: brought }, () => deck))
  const players = await Player.createMany(
    decks.map((_, seat) => ({ name: `Field ${created} ${seat}` }))
  )
  const entries = await Entry.createMany(
    decks.map((deck, seat) => ({
      ...deck,
      tournamentId: tournament.id,
      playerId: players[seat].id,
    }))
  )
  return { id: tournament.id, entries }
}

test.group('An event against the field of its moment', () => {
  test('one deck in twelve is no less than one in twelve of the field', async ({
    client,
    assert,
  }) => {
    await eventOn(A_WEEK_BEFORE, [
      [MACE, 17],
      [HEMLOCK, 183],
    ])
    const { id } = await eventOn(SATURDAY, [
      [MACE, 1],
      [HEMLOCK, 11],
    ])

    const { more, less, decks } = await reportOf(client, id)
    const mace = decks.find((deck) => deck.leader === MACE.leaderName)!
    assert.isBelow(mace.delta!, 0)
    assert.deepEqual([more, less], [[], []])
  })

  test('what many more brought is told, and what nobody did, though it is not in the room', async ({
    client,
    assert,
  }) => {
    await eventOn(A_WEEK_BEFORE, [
      [MACE, 80],
      [HEMLOCK, 116],
      [WICKET, 4],
    ])
    const { id } = await eventOn(SATURDAY, [
      [HEMLOCK, 24],
      [WICKET, 6],
    ])

    const { more, less } = await reportOf(client, id)
    assert.deepEqual(
      more.map(({ leader, entries }) => [leader, entries]),
      [[WICKET.leaderName, 6]]
    )
    assert.deepEqual(
      less.map(({ leader, entries }) => [leader, entries]),
      [[MACE.leaderName, 0]]
    )
  })

  test('the field is the other events of those weeks, the last ones counting most', async ({
    client,
    assert,
  }) => {
    const { id } = await eventOn(SATURDAY, [[MACE, 10]])
    const alone = await reportOf(client, id)
    assert.isNull(alone.field)

    await eventOn(A_WEEK_BEFORE, [[HEMLOCK, 20]])
    await eventOn(SUNDAY, [[MACE, 20]])
    await eventOn(TWO_WEEKS_LATER, [[LATECOMER, 50]])
    await eventOn(SATURDAY, [[LATECOMER, 50]], 'Eternal')

    const { field, decks } = await reportOf(client, id)
    assert.deepEqual(field, { set: SET, until: SUNDAY, events: 2, lists: 40 })
    // Twenty lists of that weekend, and twenty of the one before at half their weight.
    assert.equal(decks[0].fieldShare, 66.67)
  })

  test('the record is in matches, the rate in games', async ({ client, assert }) => {
    const { id, entries } = await eventOn(SATURDAY, [
      [MACE, 1],
      [HEMLOCK, 1],
    ])
    const [mace, hemlock] = entries
    const round = await Round.create({ tournamentId: id, name: 'Round 1' })
    const met = (opponent: Entry | null, winner: Winner, [wins, losses, draws]: number[]) =>
      Match.create({
        roundId: round.id,
        entryId: mace.id,
        opponentEntryId: opponent?.id ?? null,
        winner,
        wins,
        losses,
        draws,
        original: true,
      })
    await met(hemlock, 'player', [2, 1, 0])
    await met(hemlock, 'draw', [0, 0, 3])
    await met(null, 'draw', [0, 0, 0])

    const { decks } = await reportOf(client, id)
    const { wins, losses, draws, winPercentage } = decks.find((deck) => deck.wins > 0)!
    assert.deepEqual({ wins, losses, draws }, { wins: 2, losses: 0, draws: 1 })
    assert.equal(winPercentage, 66.67)
  })
})

async function reportOf(client: ApiClient, id: number) {
  const response = await client.get(`/api/v1/tournaments/${id}/decks`)
  response.assertStatus(200)
  return response.body().data as TournamentDecksReport
}
