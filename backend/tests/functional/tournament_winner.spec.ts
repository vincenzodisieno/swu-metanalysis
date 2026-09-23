import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import { PERMISSION_SLUGS } from '#constants/permissions'

type Row = { id: number; winner: { playerName: string; leader: string; base: string } | null }

let seq = 0

/**
 * A country of its own, so the list can be narrowed to this test's rows.
 *
 * Asking for a page of every tournament and looking for one in it worked only
 * while the archive was small: against a copy of production the row is on page
 * fourteen, and the test failed for a reason that had nothing to do with what
 * it checks.
 */
const COUNTRY = 'Winnerland'

async function tournament(type: string) {
  return Tournament.create({
    type,
    players: 8,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Test',
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-${seq++}`,
    country: COUNTRY,
    format: 'Premier',
  })
}

async function entry(tournamentId: number, rank: number | null, name: string) {
  const player = await Player.create({ name })
  return Entry.create({
    tournamentId,
    playerId: player.id,
    leaderName: 'Sabine Wren',
    baseName: 'Energy Conversion Lab',
    rank,
  })
}

async function rowsFor(client: import('@japa/api-client').ApiClient) {
  const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
  const response = await client
    .get('/api/v1/tournaments')
    .qs({
      perPage: 100,
      q: JSON.stringify({
        filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
        sort: [],
      }),
    })
    .loginAs(user)
  response.assertStatus(200)
  return response.body().data as Row[]
}

test.group('Tournament winner', () => {
  test('the list names whoever finished first', async ({ client, assert }) => {
    const event = await tournament('Winner Test A')
    await entry(event.id, 2, 'Runner Up')
    await entry(event.id, 1, 'The Winner')

    const rows = await rowsFor(client)
    const row = rows.find((candidate) => candidate.id === event.id)

    assert.equal(row?.winner?.playerName, 'The Winner')
    assert.equal(row?.winner?.leader, 'Sabine Wren')
    assert.equal(row?.winner?.base, 'Energy Conversion Lab')
  })

  test('an event with no standings says nothing rather than guessing', async ({
    client,
    assert,
  }) => {
    const event = await tournament('Winner Test B')
    // Entries exist - people registered - but nobody has a placing, which is
    // what an import that never got the standings looks like.
    await entry(event.id, null, 'Unplaced One')
    await entry(event.id, null, 'Unplaced Two')

    const rows = await rowsFor(client)
    const row = rows.find((candidate) => candidate.id === event.id)

    assert.isNull(row?.winner ?? null)
  })
})
