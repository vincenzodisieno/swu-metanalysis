import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import Round from '#models/round'
import Match from '#models/match'
import DeckCard from '#models/deck_card'
import type { EntryDetail } from '#managers/entry_manager'

let seq = 0

async function event() {
  return Tournament.create({
    type: 'Store Showdown',
    players: 8,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Test',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/run-${Date.now()}-${seq++}`,
    country: 'Italy',
    format: 'Premier',
  })
}

/**
 * With a card on it, because the detail route only answers for a list that was
 * actually published - see EntryManager.preload.
 */
async function entryFor(tournamentId: number, name: string, leader: string) {
  const playerName = `${name}-${Date.now()}-${seq++}`
  const player = await Player.create({ name: playerName })
  const entry = await Entry.create({
    tournamentId,
    playerId: player.id,
    leaderName: leader,
    baseName: 'Energy Conversion Lab',
    rank: 1,
  })
  await DeckCard.create({ entryId: entry.id, name: 'Vanquish', quantity: 3, zone: 'main' })

  return { entry, playerName }
}

/** Both sides of one match, the way the import writes them. */
async function pair(
  roundId: number,
  a: Entry,
  b: Entry | null,
  winner: 'player' | 'opponent' | 'draw'
) {
  await Match.create({
    roundId,
    entryId: a.id,
    opponentEntryId: b?.id ?? null,
    wins: winner === 'player' ? 2 : winner === 'opponent' ? 1 : 1,
    losses: winner === 'player' ? 1 : winner === 'opponent' ? 2 : 1,
    draws: 0,
    original: true,
    winner,
  })
  if (!b) return

  await Match.create({
    roundId,
    entryId: b.id,
    opponentEntryId: a.id,
    wins: winner === 'opponent' ? 2 : winner === 'player' ? 1 : 1,
    losses: winner === 'opponent' ? 1 : winner === 'player' ? 2 : 1,
    draws: 0,
    original: false,
    winner: winner === 'draw' ? 'draw' : winner === 'player' ? 'opponent' : 'player',
  })
}

async function detailOf(client: import('@japa/api-client').ApiClient, id: number) {
  const user = await User.create({
    fullName: 'Rex Base',
    email: `run-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })
  const response = await client.get(`/api/v1/entries/${id}`).loginAs(user)
  response.assertStatus(200)

  return response.body().data as EntryDetail
}

test.group('Entry run', () => {
  test('lists every round from this deck side of the table', async ({ client, assert }) => {
    const tournament = await event()
    const mine = await entryFor(tournament.id, 'Mine', 'Sabine Wren')
    const first = await entryFor(tournament.id, 'First', 'Luke Skywalker')
    const second = await entryFor(tournament.id, 'Second', 'Ahsoka Tano')

    const r1 = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })
    const r2 = await Round.create({ tournamentId: tournament.id, name: 'Round 2' })

    await pair(r1.id, mine.entry, first.entry, 'player')
    // Written from the other side, so the second row is the one this deck reads.
    await pair(r2.id, second.entry, mine.entry, 'player')

    const detail = await detailOf(client, mine.entry.id)

    assert.lengthOf(detail.run, 2)
    assert.deepEqual(
      detail.run.map((match) => [match.round, match.result, match.opponent?.playerName]),
      [
        ['Round 1', 'win', first.playerName],
        ['Round 2', 'loss', second.playerName],
      ]
    )
    assert.deepEqual(detail.record, { wins: 1, losses: 1, draws: 0 })
  })

  test('a bye names nobody rather than an empty player', async ({ client, assert }) => {
    const tournament = await event()
    const mine = await entryFor(tournament.id, 'Bye', 'Sabine Wren')
    const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

    await pair(round.id, mine.entry, null, 'player')

    const detail = await detailOf(client, mine.entry.id)

    assert.lengthOf(detail.run, 1)
    assert.isNull(detail.run[0].opponent)
    assert.equal(detail.run[0].result, 'win')
  })

  test('an event whose pairings were never published has an empty run', async ({
    client,
    assert,
  }) => {
    const tournament = await event()
    const mine = await entryFor(tournament.id, 'Standings only', 'Sabine Wren')

    const detail = await detailOf(client, mine.entry.id)

    assert.isEmpty(detail.run)
    assert.deepEqual(detail.record, { wins: 0, losses: 0, draws: 0 })
  })
})
