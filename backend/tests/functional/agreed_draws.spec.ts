import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import Player from '#models/player'
import { HERA, THRAWN, agreeToDraw, beats, createEvent, enter, scopeOf } from './small_field.js'

const COUNTRY = 'Drawland'

/** Hera beats Thrawn twice and loses once; then the two of them agree on two draws. */
async function seed() {
  const event = await createEvent(COUNTRY)
  const ada = await Player.create({ name: 'Drawland Ada' })
  const hera = await enter(event, HERA, { rank: 1, player: ada })
  const thrawn = await enter(event, THRAWN, { rank: 2 })
  await beats(event, hera, thrawn)
  await beats(event, hera, thrawn)
  await beats(event, thrawn, hera)
  await agreeToDraw(event, hera, thrawn)
  await agreeToDraw(event, hera, thrawn)
  return { ada, hera, event }
}

test.group('Draws agreed before playing', () => {
  const read = async (client: ApiClient, path: string, query: Record<string, string> = {}) => {
    const response = await client.get(`/api/v1/${path}`).qs({ q: scopeOf(COUNTRY), ...query })
    response.assertStatus(200)
    return (response.body() as { data: any }).data
  }

  test('a deck is not credited with matches nobody played', async ({ client, assert }) => {
    await seed()

    const scores = await read(client, 'meta/deck-scores')
    const hera = scores.find((deck: { leader: string }) => deck.leader === HERA.leader)

    assert.include(hera, { totalMatches: 3, matchWins: 2, matchLosses: 1, matchDraws: 0 })
    assert.equal(hera.rawWinPercentage, 66.67)
  })

  test('nor is a matchup, wherever it is read', async ({ client, assert }) => {
    await seed()

    const [matchup] = await read(client, 'meta/deck-matchups', HERA)
    assert.include(matchup, { matches: 3, wins: 2, losses: 1, draws: 0 })

    const matrix = await read(client, 'meta/matchups')
    for (const cell of matrix.cells) assert.include(cell, { matches: 3, draws: 0 })

    const explored = await read(client, 'explore', { rows: 'leader', columns: 'opponentLeader' })
    assert.equal(explored.total.matches, 6, 'three matches, each read from both sides')
  })

  test('a player keeps the draws in the result and not in the figures', async ({
    client,
    assert,
  }) => {
    const { ada } = await seed()

    const player = await read(client, `players/${ada.id}`)
    assert.include(player.stats, { wins: 2, losses: 1, draws: 2, winPercentage: 66.67 })

    const { archetypes, matchups } = await read(client, `players/${ada.id}/insights`)
    assert.equal(archetypes[0].matches, 3)
    assert.equal(matchups[0].matches, 3)
  })
})
