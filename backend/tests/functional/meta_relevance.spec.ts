import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'

const COUNTRY = 'Relevanceland'

const POPULAR = { leader: 'Darth Vader', base: 'Cunning' }
const STRONG = { leader: 'Han Solo', base: 'Vigilance' }
const FARMER = { leader: 'Boba Fett', base: 'Data Vault' }
const WEAK = { leader: 'Jyn Erso', base: 'Echo Base' }
const IDLE = { leader: 'Sabine Wren', base: 'Command' }
const FADING = { leader: 'Mace Windu', base: 'Vigilance' }
const RISING = { leader: 'Mace Windu', base: 'Aggression' }

/**
 * One event shaped so each figure has something to show:
 *
 *   STRONG   beats everybody it meets           8-0, so its matchups say nothing new
 *   FARMER   beats WEAK, loses to STRONG        5-5, all of it against the wrong decks
 *   POPULAR  twice the entries of anybody else  3-7
 *   WEAK     loses to FARMER, splits with POPULAR 2-6
 *   IDLE     a bye and nothing else
 */
async function seed(date = '2026-06-01') {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 11,
    set: 'ASH',
    date: DateTime.fromISO(date),
    location: 'Relevance',
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-${date}`,
    country: COUNTRY,
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  let seq = 0
  const entryFor = async (archetype: { leader: string; base: string }) => {
    const player = await Player.create({ name: `Relevance ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: archetype.leader,
      baseName: archetype.base,
    })
  }

  const p1 = await entryFor(POPULAR)
  const p2 = await entryFor(POPULAR)
  const p3 = await entryFor(POPULAR)
  const p4 = await entryFor(POPULAR)
  const s1 = await entryFor(STRONG)
  const s2 = await entryFor(STRONG)
  const f1 = await entryFor(FARMER)
  const f2 = await entryFor(FARMER)
  const w1 = await entryFor(WEAK)
  const w2 = await entryFor(WEAK)
  const idle = await entryFor(IDLE)

  // Stored from both sides, as the import stores every match.
  const beat = async (winner: Entry, loser: Entry) => {
    await Match.create({
      roundId: round.id,
      entryId: winner.id,
      opponentEntryId: loser.id,
      winner: 'player',
      wins: 2,
      losses: 0,
      draws: 0,
      original: true,
    })
    await Match.create({
      roundId: round.id,
      entryId: loser.id,
      opponentEntryId: winner.id,
      winner: 'opponent',
      wins: 0,
      losses: 2,
      draws: 0,
      original: false,
    })
  }

  for (const [winner, loser] of [
    [s1, p1],
    [s1, p2],
    [s2, p3],
    [s2, p4],
    [s1, f1],
    [s1, f2],
    [s2, f1],
    [s2, f2],
    [f1, w1],
    [f1, w2],
    [f2, w1],
    [f2, w2],
    [p1, w1],
    [p2, w2],
    [w1, p3],
    [w2, p4],
    [p3, f1],
    [f2, p4],
  ] as const) {
    await beat(winner, loser)
  }

  await Match.create({
    roundId: round.id,
    entryId: idle.id,
    opponentEntryId: null,
    winner: 'player',
    wins: 2,
    losses: 0,
    draws: 0,
    original: true,
  })
}

/** Lists that played nobody else in particular: a bye each is enough to be counted. */
async function bring(archetype: { leader: string; base: string }, lists: number, date: string) {
  const tournament = await Tournament.create({
    type: 'Store Showdown',
    players: lists,
    set: 'ASH',
    date: DateTime.fromISO(date),
    location: 'Relevance',
    structure: '1 Round Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${archetype.base}-${date}`,
    country: COUNTRY,
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  for (let seat = 0; seat < lists; seat++) {
    const player = await Player.create({ name: `Relevance ${tournament.id}-${seat}` })
    const entry = await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: archetype.leader,
      baseName: archetype.base,
    })
    await Match.create({
      roundId: round.id,
      entryId: entry.id,
      opponentEntryId: null,
      winner: 'player',
      wins: 2,
      losses: 0,
      draws: 0,
      original: true,
    })
  }
}

type Row = {
  leader: string
  base: string
  metaPercentage: number
  recentPercentage: number
  movement: 'up' | 'steady' | 'down'
  winPercentage: number
  metaRelevance: number
  metaWinPercentage: number
  rawMetaWinPercentage: number | null
}

const q = () => ({
  q: JSON.stringify({
    filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
    sort: [],
  }),
})

function rowOf(rows: Row[], archetype: { leader: string; base: string }): Row {
  const row = rows.find((r) => r.leader === archetype.leader && r.base === archetype.base)
  if (!row) throw new Error(`no row for ${archetype.leader} · ${archetype.base}`)
  return row
}

test.group('Meta relevance and meta win rate', () => {
  test('relevance is share times win rate over the field', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    response.assertStatus(200)
    const rows = response.body().data as Row[]

    assert.lengthOf(rows, 5)
    assert.closeTo(
      rows.reduce((sum, row) => sum + row.metaRelevance, 0),
      100,
      0.05
    )

    const product = (row: Row) => row.metaPercentage * row.winPercentage
    const total = rows.reduce((sum, row) => sum + product(row), 0)
    for (const row of rows) {
      assert.closeTo(row.metaRelevance, (product(row) / total) * 100, 0.05, row.leader)
    }
  })

  test('a week that passes halves what its lists weigh, and leaves the share alone', async ({
    client,
    assert,
  }) => {
    await seed('2026-06-06')
    await bring(FADING, 20, '2026-05-30')
    await bring(RISING, 20, '2026-06-07')

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as Row[]
    const [fading, rising] = [rowOf(rows, FADING), rowOf(rows, RISING)]

    // Eleven lists and twenty this week, twenty the week before at half weight.
    assert.closeTo(fading.metaPercentage, (20 / 51) * 100, 0.01)
    assert.closeTo(rising.metaPercentage, (20 / 51) * 100, 0.01)
    assert.closeTo(fading.recentPercentage, (10 / 41) * 100, 0.01)
    assert.closeTo(rising.recentPercentage, (20 / 41) * 100, 0.01)

    const product = (row: Row) => row.recentPercentage * row.winPercentage
    const total = rows.reduce((sum, row) => sum + product(row), 0)
    assert.closeTo(rising.metaRelevance, (product(rising) / total) * 100, 0.05)
    assert.isAbove(rising.metaRelevance, fading.metaRelevance)
    assert.deepEqual([fading.movement, rising.movement], ['down', 'up'])
  })

  test('every deck carries its interval and a band read off it', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as (Row & {
      metaWinInterval: [number, number]
      winInterval: [number, number]
      band: string
    })[]

    for (const row of rows) {
      assert.isAtMost(row.winInterval[0], row.winPercentage, row.leader)
      assert.isAtLeast(row.winInterval[1], row.winPercentage, row.leader)
      assert.isAtMost(row.metaWinInterval[0], row.metaWinPercentage, row.leader)
      assert.isAtLeast(row.metaWinInterval[1], row.metaWinPercentage, row.leader)
      assert.include(['above', 'level', 'below', 'thin'], row.band)
    }
    // Eight wins out of eight clear 50% even through the prior; nothing else here
    // has enough to say it beats the field.
    const strong = rows.find((row) => row.leader === STRONG.leader)
    assert.equal(strong?.band, 'above')
    assert.isTrue(
      rows.filter((row) => row !== strong).every((row) => row.band !== 'above'),
      'only the deck that never lost is above the field'
    )
  })

  test('the table is ordered by relevance', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as Row[]

    const order = rows.map((row) => row.metaRelevance)
    assert.deepEqual(
      order,
      [...order].sort((a, b) => b - a)
    )
  })

  test('a deck whose wins came against the decks that weigh least reads lower', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as Row[]
    const farmer = rowOf(rows, FARMER)

    assert.isBelow(farmer.metaWinPercentage, farmer.winPercentage)
    assert.isNotNull(farmer.rawMetaWinPercentage)
    assert.isBelow(farmer.rawMetaWinPercentage!, 50)
  })

  test('matchups that all agree with the record leave the win rate as it is', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as Row[]
    const strong = rowOf(rows, STRONG)

    assert.equal(strong.metaWinPercentage, strong.winPercentage)
    assert.equal(strong.rawMetaWinPercentage, 100)
  })

  test('a deck that met nobody keeps its win rate and has no raw figure', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/meta/deck-scores').qs(q())
    const rows = response.body().data as Row[]
    const idle = rowOf(rows, IDLE)

    assert.equal(idle.metaWinPercentage, idle.winPercentage)
    assert.isNull(idle.rawMetaWinPercentage)
  })
})
