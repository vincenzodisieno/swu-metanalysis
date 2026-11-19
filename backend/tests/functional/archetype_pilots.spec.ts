import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'

const COUNTRY = 'Pilotland'
const DECK = { leader: 'Han Solo', base: 'Vigilance' }

let seq = 0

async function event(players: number) {
  return Tournament.create({
    type: 'Store Showdown',
    players,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: `Pilots ${seq++}`,
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${930000 + seq}`,
    country: COUNTRY,
    format: 'Premier',
    finished: true,
  })
}

/**
 * Three pilots on one archetype across a big event and a small one:
 *
 *   Ace     wins the twenty-player event
 *   Steady  makes its top 8, then wins a ten-player event, which has no cut
 *   Rookie  finishes twelfth at the big one
 */
async function seed() {
  const big = await event(20)
  const small = await event(10)
  const player = (name: string) => Player.create({ name: `${name} ${seq++}` })
  const ace = await player('Ace')
  const steady = await player('Steady')
  const rookie = await player('Rookie')

  const entry = (tournamentId: number, playerId: number, rank: number) =>
    Entry.create({
      tournamentId,
      playerId,
      rank,
      leaderName: DECK.leader,
      baseName: DECK.base,
    })

  await entry(big.id, ace.id, 1)
  await entry(big.id, steady.id, 5)
  await entry(big.id, rookie.id, 12)
  await entry(small.id, steady.id, 1)
  return { ace, steady, rookie }
}

const q = JSON.stringify({
  filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
  sort: [],
})

test.group('Archetype pilots', () => {
  test('titles and top 8s count only where there was a cut', async ({ client, assert }) => {
    const { ace, steady } = await seed()

    const response = await client.get('/api/v1/meta/deck-pilots').qs({ q, ...DECK })
    response.assertStatus(200)
    const report = response.body().data

    assert.equal(report.top8, 2)
    assert.equal(report.titles, 1)
    assert.equal(report.titleConversion, 50)

    const [first, second] = report.pilots
    assert.equal(first.playerId, ace.id)
    assert.equal(first.titles, 1)
    assert.equal(second.playerId, steady.id)
    // The ten-player win is a best finish, not a title.
    assert.equal(second.titles, 0)
    assert.equal(second.top8, 1)
    assert.equal(second.bestRank, 1)
    assert.equal(second.entries, 2)
  })
})
