import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import Player from '#models/player'
import {
  HERA,
  THRAWN,
  beats,
  bye,
  createCard,
  createEvent,
  enter,
  lists,
  scopeOf,
  type Filter,
} from './small_field.js'
import type { ExploreColumnDimension } from '#constants/explore'
import type { ExploreQuestion, ExploreReport, ExploreRow } from '#managers/explore_manager'

const COUNTRY = 'Exploreland'

/**
 * Two events a month apart.
 *
 *   June  32 players  Hera (1st, won twice), Hera (20th, a bye), Thrawn (5th, lost twice)
 *   July  12 players  Thrawn (1st, beat Hera), Hera (9th) - too small for a palmarès
 *
 * The first Hera and the July one are the same player.
 */
async function seed() {
  const june = await createEvent(COUNTRY, { players: 32, date: '2026-06-06' })
  const july = await createEvent(COUNTRY, { players: 12, cutSize: 0, date: '2026-07-04' })
  const regular = await Player.create({ name: 'Explore Regular' })

  const champion = await enter(june, HERA, { rank: 1, player: regular })
  const other = await enter(june, HERA, { rank: 20 })
  const beaten = await enter(june, THRAWN, { rank: 5 })
  await beats(june, champion, beaten)
  await beats(june, champion, beaten)
  await bye(june, other)

  const winner = await enter(july, THRAWN, { rank: 1 })
  const loser = await enter(july, HERA, { rank: 9, player: regular })
  await beats(july, winner, loser)

  const shared = await createCard('Explore Shared')
  const single = await createCard('Explore Single')
  await lists(champion, shared)
  await lists(champion, single)
  await lists(beaten, shared)
}

const rowOf = (rows: ExploreRow[], leader: string) => rows.find((row) => row.leader === leader)!

test.group('Explorer', () => {
  const ask = async (client: ApiClient, query: Question, ...filters: Filter[]) => {
    const response = await client
      .get('/api/v1/explore')
      .qs({ ...query, q: scopeOf(COUNTRY, ...filters) })
    response.assertStatus(200)
    return response.body().data as ExploreReport
  }

  test('counts lists, players, matches and results once each', async ({ client, assert }) => {
    await seed()

    const { rows, total, rowCount } = await ask(client, { rows: 'leader' })

    assert.equal(rowCount, 2)
    assert.include(total, { entries: 5, players: 4, tournaments: 2, matches: 6 })

    const hera = rowOf(rows, HERA.leader)
    assert.include(hera, { entries: 3, players: 2, matches: 3, wins: 2, losses: 1, share: 60 })
    assert.equal(hera.rawWinPercentage, 66.67, 'the bye is not a match')
    assert.isBelow(hera.winPercentage!, 66.67, 'three matches are pulled toward the mean')
  })

  test('titles and top 8s only count where the room was big enough', async ({ client, assert }) => {
    await seed()

    const { rows } = await ask(client, { rows: 'leader' })

    assert.include(rowOf(rows, HERA.leader), { titles: 1, top8: 1 })
    assert.include(rowOf(rows, THRAWN.leader), { titles: 0, top8: 1 })
  })

  test('columns split every row, and add up to it', async ({ client, assert }) => {
    await seed()

    const { rows, columns } = await ask(client, { rows: 'leader', columns: 'month' })

    assert.deepEqual(
      columns.map((column) => column.label),
      ['2026-06', '2026-07'],
      'months read from the oldest'
    )
    const hera = rowOf(rows, HERA.leader)
    assert.deepEqual(
      hera.cells.map((cell) => cell?.entries),
      [2, 1]
    )
    assert.equal(hera.cells[0]!.share, 66.67, 'the share of a cell is of its own column')
  })

  test('against an opponent a list counts once per deck met, and has no cut', async ({
    client,
    assert,
  }) => {
    await seed()

    const { rows } = await ask(client, { rows: 'opponentLeader' }, leaderIs(HERA.leader))

    assert.lengthOf(rows, 1)
    assert.include(rows[0], { leader: THRAWN.leader, matches: 3, wins: 2, entries: 2 })
    assert.isNull(rows[0].conversionLift)
  })

  test('cards are read against the lists on record, not summed over', async ({
    client,
    assert,
  }) => {
    await seed()

    const { rows, total } = await ask(client, { rows: 'card' })

    assert.deepEqual(
      rows.map((row) => [row.label, row.entries]),
      [
        ['Explore Shared', 2],
        ['Explore Single', 1],
      ]
    )
    assert.equal(total.entries, 2, 'only two lists were published')
    assert.equal(rows[0].share, 100)
  })

  test('a card filter keeps the lists that play it', async ({ client, assert }) => {
    await seed()

    const { rows } = await ask(
      client,
      { rows: 'leader' },
      { field: 'withCard', operator: 'eq', value: 'Explore Single' }
    )

    assert.deepEqual(
      rows.map((row) => row.leader),
      [HERA.leader]
    )
  })

  test('a minimum of matches hides rows and leaves the total alone', async ({ client, assert }) => {
    await seed()

    const { rows, total } = await ask(client, { rows: 'player', minMatches: 3 })

    assert.deepEqual(
      rows.map((row) => row.label),
      ['Explore Regular']
    )
    assert.equal(total.entries, 5)
  })

  test('sorts by the figure asked for', async ({ client, assert }) => {
    await seed()

    const best = await ask(client, { rows: 'leader', sort: 'winPercentage' })
    const worst = await ask(client, { rows: 'leader', sort: 'winPercentage', direction: 'asc' })

    assert.equal(best.rows[0].leader, HERA.leader)
    assert.equal(worst.rows[0].leader, THRAWN.leader)
  })

  test('refuses what is not a dimension, and cards as columns', async ({ client }) => {
    const unknown = await client
      .get('/api/v1/explore')
      .qs({ rows: 'e.id; drop table entries' as 'deck' })
    const cards = await client
      .get('/api/v1/explore')
      .qs({ rows: 'deck', columns: 'card' as 'deck' })

    unknown.assertStatus(422)
    cards.assertStatus(422)
  })
})

type Question = Omit<ExploreQuestion, 'filters' | 'columns'> & { columns?: ExploreColumnDimension }

const leaderIs = (leader: string) => ({ field: 'leaderLabel', operator: 'eq', value: leader })
