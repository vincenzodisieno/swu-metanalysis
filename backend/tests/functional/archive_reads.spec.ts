import { test } from '@japa/runner'
import { DateTime } from 'luxon'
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
  type Deck,
  type Event,
  type Filter,
} from './small_field.js'

const COUNTRY = 'Archiveland'

async function ask(client: ApiClient, path: string, ...filters: Filter[]) {
  const response = await client.get(`/api/v1/${path}`).qs({ q: scopeOf(COUNTRY, ...filters) })
  response.assertStatus(200)
  return response.body() as { data: any }
}

/** Only an entry with its cards on record is a decklist. */
async function enterWithList(event: Event, deck: Deck, options: { rank?: number } = {}) {
  const entry = await enter(event, deck, options)
  await lists(entry, await createCard(`Archive Filler ${entry.id}`))
  return entry
}

test.group('Decklists', () => {
  test('a placement picked in the filter bar cuts the list', async ({ client, assert }) => {
    const event = await createEvent(COUNTRY)
    for (const rank of [1, 8, 9]) await enterWithList(event, HERA, { rank })

    // The bar writes `eq` for a single choice; the pages write `lte` in their links.
    for (const operator of ['eq', 'lte']) {
      const { data } = await ask(client, 'entries', { field: 'placement', operator, value: '8' })
      assert.sameMembers(
        data.map((entry: { rank: number }) => entry.rank),
        [1, 8]
      )
    }
  })

  test('each list carries its record as the event counts it, a bye included', async ({
    client,
    assert,
  }) => {
    const event = await createEvent(COUNTRY)
    const winner = await enterWithList(event, HERA, { rank: 1 })
    const loser = await enterWithList(event, THRAWN, { rank: 2 })
    const unpaired = await enterWithList(event, THRAWN, { rank: 3 })
    await beats(event, winner, loser)
    await bye(event, winner)

    const { data } = await ask(client, 'entries')
    const recordOf = (id: number) => data.find((entry: { id: number }) => entry.id === id).record

    assert.deepEqual(recordOf(winner.id), { wins: 2, losses: 0, draws: 0 })
    assert.isNull(recordOf(unpaired.id), 'no pairings published is not a record of zero')
  })

  test('every card asked for has to be there, told apart by subtitle', async ({
    client,
    assert,
  }) => {
    const farmboy = await createCard('Archive Luke', 'Farmboy')
    const jedi = await createCard('Archive Luke', 'Jedi')
    const saber = await createCard('Archive Saber')
    const event = await createEvent(COUNTRY)
    const both = await enter(event, HERA)
    const one = await enter(event, HERA)
    await lists(both, farmboy)
    await lists(both, saber)
    await lists(one, jedi)
    await lists(one, saber)

    const idsWith = async (field: string, value: string | string[]) => {
      const operator = Array.isArray(value) ? 'in' : 'eq'
      const { data } = await ask(client, 'entries', { field, operator, value })
      return data.map((entry: { id: number }) => entry.id)
    }

    assert.sameMembers(await idsWith('withCard', String(saber.id)), [both.id, one.id])
    assert.deepEqual(await idsWith('withCard', String(farmboy.id)), [both.id])
    assert.deepEqual(await idsWith('withCard', 'Archive Luke, Farmboy'), [both.id])
    assert.deepEqual(await idsWith('withCard', [String(saber.id), String(jedi.id)]), [one.id])
    assert.deepEqual(await idsWith('withoutCard', String(jedi.id)), [both.id])
  })
})

test.group('Players', () => {
  test('the list names the last deck and the results that count', async ({ client, assert }) => {
    const player = await Player.create({ name: `Archive Player ${Date.now()}` })
    const big = await createEvent(COUNTRY, { players: 40, date: '2026-05-02' })
    const small = await createEvent(COUNTRY, { players: 9, date: '2026-06-06' })
    await enter(big, HERA, { rank: 1, player })
    await enter(small, THRAWN, { rank: 1, player })

    const response = await client.get('/api/v1/players').qs({
      q: JSON.stringify({
        filters: [{ field: 'name', operator: 'contains', value: player.name }],
        sort: [],
      }),
    })
    response.assertStatus(200)
    const [row] = response.body().data

    assert.include(row.latestDeck, { leader: THRAWN.leader, base: THRAWN.base })
    assert.equal(row.titles, 1, 'nine players are not a title')
    assert.equal(row.top8, 1)
  })
})

test.group('Tournaments', () => {
  test('an event is found by its shop or its town', async ({ client, assert }) => {
    const { tournament } = await createEvent(COUNTRY)

    const found = await ask(client, 'tournaments', {
      field: 'location',
      operator: 'contains',
      value: 'piccolo',
    })
    const missed = await ask(client, 'tournaments', {
      field: 'location',
      operator: 'contains',
      value: 'elsewhere',
    })

    assert.deepEqual(
      found.data.map((row: { id: number }) => row.id),
      [tournament.id]
    )
    assert.lengthOf(missed.data, 0)
  })
})

test.group('Search', () => {
  test('one box finds cards, players and events, words in any order', async ({
    client,
    assert,
  }) => {
    const card = await createCard('Zorbulon', 'Of The Search')
    const player = await Player.create({ name: 'Zorbulon Fan' })
    const event = await createEvent('Zorbulonia', { type: 'Zorbulon Cup' })
    await enter(event, HERA, { player })

    const search = async (text: string) => {
      const response = await client.get('/api/v1/search').qs({ text })
      response.assertStatus(200)
      return response.body().data
    }

    const all = await search('zorbulon')
    assert.equal(all.cards[0].id, card.id)
    assert.equal(all.players[0].id, player.id)
    assert.equal(all.tournaments[0].id, event.tournament.id)

    const reversed = await search('cup zorbulonia')
    assert.equal(reversed.tournaments[0].id, event.tournament.id)

    const literal = await search('zorbulon%fan')
    assert.lengthOf(literal.players, 0, 'a percent sign is a character, not a pattern')
  })

  test('a single letter is not a search', async ({ client }) => {
    const response = await client.get('/api/v1/search').qs({ text: 'z' })
    response.assertStatus(422)
  })
})

test.group('Meta over time', () => {
  test('a deck comes with the weeks it was played in, and only those', async ({
    client,
    assert,
  }) => {
    const first = await createEvent(COUNTRY, { date: '2026-05-02' })
    const second = await createEvent(COUNTRY, { date: '2026-05-09' })
    await beats(first, await enter(first, HERA), await enter(first, THRAWN))
    await beats(second, await enter(second, HERA), await enter(second, HERA))

    const { data } = await ask(client, 'meta/deck-trend')
    const pointsOf = (leader: string) =>
      data.decks
        .find((deck: { leader: string }) => deck.leader === leader)
        .points.map((point: { bucket: string; metaPercentage: number }) => [
          point.bucket,
          point.metaPercentage,
        ])

    assert.deepEqual(data.buckets, ['2026-04-27', '2026-05-04'])
    assert.deepEqual(pointsOf(HERA.leader), [
      ['2026-04-27', 50],
      ['2026-05-04', 100],
    ])
    assert.deepEqual(pointsOf(THRAWN.leader), [['2026-04-27', 50]])
  })
})

test.group('Matchup matrix', () => {
  test('a cell carries an expectation short of its raw result', async ({ client, assert }) => {
    const event = await createEvent(COUNTRY, {
      date: DateTime.now().minus({ days: 20 }).toISODate()!,
    })
    const hera = await enter(event, HERA)
    const thrawn = await enter(event, THRAWN)
    await beats(event, hera, thrawn)

    const { data } = await ask(client, 'meta/matchups')
    const index = data.archetypes.findIndex(
      (deck: { leader: string }) => deck.leader === HERA.leader
    )
    const cell = data.cells.find(
      (candidate: { player: number; opponent: number }) =>
        candidate.player === index && candidate.opponent !== index
    )

    assert.isAbove(data.archetypes[index].relevance, 50, 'half the lists, and the better half')
    assert.equal(cell.winPercentage, 100)
    assert.isBelow(cell.expected, 100, 'one match is no certainty')
    assert.isAtLeast(cell.expected, 50)
  })
})
