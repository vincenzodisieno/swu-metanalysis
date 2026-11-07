import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import DeckCard from '#models/deck_card'
import { PERMISSION_SLUGS } from '#constants/permissions'

type Row = {
  id: number
  finished: boolean
  winner: { playerName: string; leader: string; base: string } | null
}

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

async function tournament(type: string, finished = true) {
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
    finished,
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

  test('an event still being played names nobody', async ({ client, assert }) => {
    // First after round three of six, which is what melee's standings say
    // while the rest of the event is still on the tables.
    const event = await tournament('Winner Test C', false)
    await entry(event.id, 1, 'Leading For Now')
    await entry(event.id, 2, 'Close Behind')

    const rows = await rowsFor(client)
    const row = rows.find((candidate) => candidate.id === event.id)

    assert.isFalse(row?.finished)
    assert.isNull(row?.winner ?? null)
  })

  test('a cut is made only at an event that is over', async ({ client, assert }) => {
    const over = await tournament('Winner Test D')
    const running = await tournament('Winner Test E', false)
    const made = await entry(over.id, 3, 'Top Four')
    const provisional = await entry(running.id, 3, 'Third For Now')
    // The list carries published decks only.
    for (const listed of [made, provisional]) {
      await DeckCard.create({ entryId: listed.id, name: 'Sabine Wren', quantity: 3, zone: 'main' })
    }

    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    const response = await client
      .get('/api/v1/entries')
      .qs({
        perPage: 100,
        q: JSON.stringify({
          filters: [
            { field: 'country', operator: 'eq', value: COUNTRY },
            { field: 'placement', operator: 'lte', value: 8 },
          ],
          sort: [],
        }),
      })
      .loginAs(user)
    response.assertStatus(200)
    const ids = (response.body().data as { id: number }[]).map((row) => row.id)

    assert.include(ids, made.id)
    assert.notInclude(ids, provisional.id)
  })
})
