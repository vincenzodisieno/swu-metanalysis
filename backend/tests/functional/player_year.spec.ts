import { test } from '@japa/runner'
import Player from '#models/player'
import {
  agreeToDraw,
  beats,
  bye,
  createEvent,
  enter,
  HERA,
  THRAWN,
  type Deck,
  type Event,
} from './small_field.js'

/** Years after anything the development database holds, so only these events are in it. */
const YEAR = 2090

const inYear = (month: number, options: Parameters<typeof createEvent>[1] = {}) =>
  createEvent('Testland', { date: `${YEAR}-${String(month).padStart(2, '0')}-10`, ...options })

const somebody = (name: string) => Player.create({ name })

/** Enters and beats that many people, each one there for this event only. */
async function winsAt(event: Event, player: Player, deck: Deck, wins: number, rank?: number) {
  const entry = await enter(event, deck, { player, rank })
  for (let match = 0; match < wins; match++) await beats(event, entry, await enter(event, THRAWN))
  return entry
}

test.group("A player's year", () => {
  test('counts what went well and leaves the losses out', async ({ client, assert }) => {
    const ada = await somebody('Ada')
    const spring = await inYear(4, { players: 40 })
    await winsAt(spring, ada, HERA, 3, 1)
    const summer = await inYear(7, { players: 60 })
    const entry = await winsAt(summer, ada, HERA, 2, 6)
    await beats(summer, await enter(summer, THRAWN), entry)
    await bye(summer, entry)

    const response = await client.get(`/api/v1/players/${ada.id}/years/${YEAR}`)
    response.assertStatus(200)
    const { data } = response.body()
    assert.containSubset(data, { events: 2, matchWins: 5, titles: 1, top8: 2, countries: 1 })
    assert.equal(data.deck.leader, HERA.leader)
    assert.equal(data.deck.events, 2)
    assert.containSubset(data.beaten, { leader: THRAWN.leader, wins: 5 })
    assert.notProperty(data, 'matches')
    assert.notProperty(data, 'losses')
  })

  test('a run of wins goes on from one event to the next, and a loss ends it', async ({
    client,
    assert,
  }) => {
    const ada = await somebody('Ada')
    await winsAt(await inYear(4), ada, HERA, 2)
    const summer = await inYear(7)
    const entry = await winsAt(summer, ada, HERA, 2)
    await beats(summer, await enter(summer, THRAWN), entry)
    for (let match = 0; match < 3; match++) await beats(summer, entry, await enter(summer, THRAWN))

    const response = await client.get(`/api/v1/players/${ada.id}/years/${YEAR}`)
    assert.equal(response.body().data.streak, 4)
  })

  test('a draw agreed before playing does not end a run of wins', async ({ client, assert }) => {
    const ada = await somebody('Ada')
    const spring = await inYear(4)
    const entry = await winsAt(spring, ada, HERA, 2)
    await agreeToDraw(spring, entry, await enter(spring, THRAWN))
    await beats(spring, entry, await enter(spring, THRAWN))

    const response = await client.get(`/api/v1/players/${ada.id}/years/${YEAR}`)
    assert.equal(response.body().data.streak, 3)
  })

  test('the best finish is the one that left the most people behind', async ({
    client,
    assert,
  }) => {
    const ada = await somebody('Ada')
    await enter(await inYear(3, { players: 8 }), HERA, { player: ada, rank: 1 })
    const large = await enter(await inYear(5, { players: 900 }), HERA, { player: ada, rank: 5 })

    const response = await client.get(`/api/v1/players/${ada.id}/years/${YEAR}`)
    const { data } = response.body()
    assert.equal(data.best.entryId, large.id)
    // Eight people are too few for a title; see PALMARES_EVENT.
    assert.equal(data.titles, 0)
    assert.equal(data.top8, 1)
  })

  test('nobody is told that their best finish was near the bottom', async ({ client, assert }) => {
    const ada = await somebody('Ada')
    await enter(await inYear(3, { players: 74 }), HERA, { player: ada, rank: 69 })

    const response = await client.get(`/api/v1/players/${ada.id}/years/${YEAR}`)
    assert.isNull(response.body().data.best)
  })

  test('says how many players did less, and never counts the player among them', async ({
    client,
    assert,
  }) => {
    const [ada, bea] = [await somebody('Ada'), await somebody('Bea')]
    const event = await inYear(4)
    // Two people beaten by Ada, one by Bea: five players, four others.
    await winsAt(event, ada, HERA, 2)
    await winsAt(event, bea, HERA, 1)

    const aheadOf = async ({ id }: Player) => {
      const response = await client.get(`/api/v1/players/${id}/years/${YEAR}`)
      return response.body().data.ahead
    }
    assert.deepEqual(await aheadOf(ada), { events: 0, matchWins: 100 })
    assert.deepEqual(await aheadOf(bea), { events: 0, matchWins: 75 })
  })

  test('a year they did not play in is not found', async ({ client }) => {
    const ada = await somebody('Ada')
    await enter(await inYear(4), HERA, { player: ada })

    const next = await client.get(`/api/v1/players/${ada.id}/years/${YEAR + 1}`)
    next.assertStatus(404)
    const nobody = await client.get(`/api/v1/players/999999999/years/${YEAR}`)
    nobody.assertStatus(404)
    const before = await client.get(`/api/v1/players/${ada.id}/years/1999`)
    before.assertStatus(422)
  })

  test('the year of everybody counts each match once', async ({ client, assert }) => {
    const event = await inYear(4)
    const [ada, bea] = [await enter(event, HERA), await enter(event, THRAWN)]
    await beats(event, ada, bea)
    await bye(event, ada)

    const response = await client.get(`/api/v1/players/years/${YEAR}`)
    assert.deepEqual(response.body().data, {
      year: YEAR,
      players: 2,
      events: 1,
      countries: 1,
      matches: 1,
    })
  })
})
