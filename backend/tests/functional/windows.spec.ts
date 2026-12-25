import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import FormatChange from '#models/format_change'

const COUNTRY = 'Windowland'

let seq = 0

/**
 * Two events in the same set: one this week, one two months back. Enough to
 * tell the rolling windows apart from the ones that name a stretch.
 */
async function seed() {
  const event = async (date: string) => {
    const tournament = await Tournament.create({
      type: 'Planetary Qualifier',
      players: 10,
      set: 'ASH',
      date: DateTime.fromISO(date),
      location: `Win ${seq++}`,
      structure: '4 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${920000 + seq}`,
      country: COUNTRY,
      format: 'Premier',
    })
    const player = await Player.create({ name: `Win ${seq++}` })
    await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Jyn Erso',
      baseName: 'Echo Base',
    })
  }

  await event(DateTime.now().minus({ days: 2 }).toISODate() as string)
  await event(DateTime.now().minus({ days: 60 }).toISODate() as string)
}

const q = () => ({
  q: JSON.stringify({
    filters: [
      { field: 'country', operator: 'eq', value: COUNTRY },
      { field: 'format', operator: 'eq', value: 'Premier' },
    ],
    sort: [],
  }),
})

test.group('Time windows', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/meta/windows')

    response.assertStatus(200)
  })

  test('each window carries the sample it would give', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/meta/windows').qs(q())
    response.assertStatus(200)

    const windows = response.body().data as { id: string; entries: number; from: string | null }[]
    const of = (id: string) => windows.find((row) => row.id === id)!

    assert.deepEqual(
      windows.map((row) => row.id),
      ['all', 'week', 'month'],
      'no set in the scope, so no period to cut it into'
    )
    assert.equal(of('week').entries, 1, 'only the recent event is inside seven days')
    assert.equal(of('all').entries, 2)
    // The rolling windows are lower bounds; a window that ended somewhere would
    // be the bug the period filter had.
    assert.isNotNull(of('week').from)
    assert.isNull(of('all').from)
  })

  test('keeps the set the reader is in, and counts each of its periods', async ({
    client,
    assert,
  }) => {
    await seed()
    await FormatChange.create({
      format: 'Premier',
      cardName: 'Windowland Ban',
      kind: 'ban',
      effectiveOn: DateTime.now().minus({ days: 30 }),
    })

    const scoped = JSON.parse(q().q)
    scoped.filters.push({ field: 'set', operator: 'eq', value: 'ASH' })
    const response = await client.get('/api/v1/meta/windows').qs({ q: JSON.stringify(scoped) })
    response.assertStatus(200)

    const windows = response.body().data as { id: string; entries: number }[]
    const periods = windows.filter((row) => row.id.startsWith('Premier|ASH|'))
    assert.isAtLeast(periods.length, 2)
    assert.equal(
      periods.reduce((sum, row) => sum + row.entries, 0),
      windows.find((row) => row.id === 'all')!.entries,
      'the periods of a set split it without losing a deck'
    )
  })

  test('a scope with nothing in it counts nothing, rather than everything', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/meta/windows').qs({
      q: JSON.stringify({
        filters: [{ field: 'country', operator: 'eq', value: 'Nowhere At All' }],
        sort: [],
      }),
    })

    response.assertStatus(200)
    const windows = response.body().data as { entries: number }[]
    assert.isTrue(windows.every((row) => row.entries === 0))
  })
})
