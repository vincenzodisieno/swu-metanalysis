import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import DeckCard from '#models/deck_card'

const SCOPE = { set: 'ASH', format: 'Premier', country: 'Coverageland' } as const

/**
 * Three events in one country: one with standings and a decklist, one with a
 * standing but no list, one that never published anything.
 */
async function seed() {
  let seq = 0
  const event = async (players: number) =>
    Tournament.create({
      type: 'Planetary Qualifier',
      players,
      set: SCOPE.set,
      date: DateTime.fromISO('2026-07-04'),
      location: `Cov ${seq++}`,
      structure: '5 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${800000 + seq}`,
      country: SCOPE.country,
      format: SCOPE.format,
    })

  const withList = await event(30)
  const withoutList = await event(20)
  await event(10)

  const entryFor = async (tournament: Tournament) => {
    const player = await Player.create({ name: `Cov ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Jyn Erso',
      baseName: 'Echo Base',
    })
  }

  const listed = await entryFor(withList)
  await DeckCard.create({ entryId: listed.id, name: 'Vanquish', quantity: 3, zone: 'main' })
  await entryFor(withoutList)
}

const q = () => ({
  q: JSON.stringify({
    filters: [{ field: 'country', operator: 'eq', value: SCOPE.country }],
    sort: [],
  }),
})

test.group('Coverage', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/meta/coverage')

    response.assertStatus(200)
  })

  test('says how many events published standings and which did not', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/coverage').qs(q())
    response.assertStatus(200)

    const data = response.body().data
    assert.equal(data.tournaments, 3)
    assert.equal(data.withStandings, 2)
    // Declared by the events themselves, standings or not.
    assert.equal(data.players, 60)
    assert.equal(data.entries, 2)
    assert.equal(data.entriesWithDeck, 1)
    assert.lengthOf(data.missing, 1)
    assert.equal(data.missing[0].players, 10)
    assert.isFalse(data.missingTruncated)
  })

  test('breaks the same tally down by week, and names who did not publish', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/meta/coverage').qs(q())
    const data = response.body().data

    // One weekend in the fixture, so one row - and the row says the same thing
    // the totals do, which is the point of having both.
    assert.lengthOf(data.weeks, 1)
    assert.equal(data.weeks[0].tournaments, 3)
    assert.equal(data.weeks[0].withStandings, 2)
    // Named after its Saturday, like every other week in the app.
    assert.equal(data.weeks[0].weekend, '2026-07-04')

    // The organiser is a public fact about a public event; these fixtures have
    // none, so the field is present and null rather than absent.
    assert.property(data.missing[0], 'organizer')
    assert.isNull(data.missing[0].organizer)
  })

  test('answers to the same filters as every other report', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/coverage').qs({
      q: JSON.stringify({
        filters: [{ field: 'country', operator: 'eq', value: 'Nowhere At All' }],
        sort: [],
      }),
    })

    response.assertStatus(200)
    assert.equal(response.body().data.tournaments, 0)
    assert.isNull(response.body().data.lastDate)
  })
})
