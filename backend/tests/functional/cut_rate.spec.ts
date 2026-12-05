import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'

const COUNTRY = 'Cutland'

const STORE_DECK = { leader: 'Hera Syndulla', base: 'Echo Base' }
const OPEN_DECK = { leader: 'Grand Admiral Thrawn', base: 'Capital City' }

type Row = {
  leader: string
  conversionEntries: number
  conversionPercentage: number | null
  rawConversionPercentage: number | null
  expectedConversionPercentage: number | null
  conversionLift: number | null
}

/**
 * Two decks that convert alike against a flat top 8 and not at all against
 * their events:
 *
 *   STORE_DECK  16-player events, top 8: half the room goes through, and so does it
 *   OPEN_DECK   40-player events, top 8: one in five goes through, it does two in five
 *
 * Plus a 10-player event with a top 8, where passing says nothing, and an entry
 * the standings never ranked.
 */
async function seed() {
  let seq = 0

  const event = async (players: number, cutSize: number) => {
    const tournament = await Tournament.create({
      type: 'Planetary Qualifier',
      players,
      cutSize,
      set: 'LAW',
      date: DateTime.fromISO('2026-06-01'),
      location: 'Cut',
      structure: '5 Rounds Swiss + Top8',
      meleeLink: `https://melee.gg/Tournament/View/cut-${Date.now()}-${seq++}`,
      country: COUNTRY,
      format: 'Premier',
    })
    const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })
    return { tournament, round }
  }

  // A bye is enough to be in the field the meta tables read.
  const enter = async (
    at: Awaited<ReturnType<typeof event>>,
    deck: { leader: string; base: string },
    rank: number | null
  ) => {
    const player = await Player.create({ name: `Cut ${at.tournament.id}-${seq++}` })
    const entry = await Entry.create({
      tournamentId: at.tournament.id,
      playerId: player.id,
      leaderName: deck.leader,
      baseName: deck.base,
      rank,
    })
    await Match.create({
      roundId: at.round.id,
      entryId: entry.id,
      opponentEntryId: null,
      winner: 'player',
      wins: 2,
      losses: 0,
      draws: 0,
      original: true,
    })
  }

  const store = await event(16, 8)
  await enter(store, STORE_DECK, 1)
  await enter(store, STORE_DECK, 12)

  const open = await event(40, 8)
  for (const rank of [2, 7, 15, 25, 33]) await enter(open, OPEN_DECK, rank)
  await enter(open, OPEN_DECK, null)

  const tiny = await event(10, 8)
  await enter(tiny, STORE_DECK, 2)
}

const q = () => ({
  q: JSON.stringify({
    filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
    sort: [],
  }),
})

function rowOf(rows: Row[], deck: { leader: string }): Row {
  const row = rows.find((candidate) => candidate.leader === deck.leader)
  if (!row) throw new Error(`no row for ${deck.leader}`)
  return row
}

test.group('Cut rate', () => {
  test('each deck is read against what its own events made likely', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    response.assertStatus(200)
    const rows = response.body().data as Row[]

    const store = rowOf(rows, STORE_DECK)
    assert.equal(store.conversionEntries, 2, 'the 10-player event has no cut worth passing')
    assert.equal(store.rawConversionPercentage, 50)
    assert.equal(store.expectedConversionPercentage, 50)
    assert.equal(store.conversionPercentage, 50, 'a rate at its expectation stays put')
    assert.equal(store.conversionLift, 1, 'and reads as what any deck would have done')

    const open = rowOf(rows, OPEN_DECK)
    assert.equal(open.conversionEntries, 5, 'an unranked entry cannot be placed')
    assert.equal(open.rawConversionPercentage, 40)
    assert.equal(open.expectedConversionPercentage, 20)
    assert.isAbove(open.conversionPercentage!, 20)
    assert.isAtMost(open.conversionPercentage!, 40)
    assert.closeTo(open.conversionLift!, open.conversionPercentage! / 20, 0.01)

    const byLift = [...rows].sort((a, b) => (b.conversionLift ?? -1) - (a.conversionLift ?? -1))
    assert.equal(byLift[0].leader, OPEN_DECK.leader, 'the store rate is higher, the lift is not')
  })

  test('players are sorted by the lift they show', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/players').qs({
      q: JSON.stringify({
        filters: [{ field: 'name', operator: 'contains', value: 'Cut ' }],
        sort: [{ field: 'conversion', direction: 'desc' }],
      }),
    })
    response.assertStatus(200)

    const lifts: number[] = []
    for (const player of response.body().data as { conversionLift: number | null }[]) {
      if (player.conversionLift !== null) lifts.push(player.conversionLift)
    }
    assert.isAbove(lifts.length, 1)
    assert.deepEqual(
      lifts,
      [...lifts].sort((a, b) => b - a)
    )
  })
})
