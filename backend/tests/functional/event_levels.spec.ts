import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Role from '#models/role'
import Tournament from '#models/tournament'
import { encodeListQuery } from '#constants/list_query'

let seq = 0

async function tournament(type: string) {
  seq += 1
  return Tournament.create({
    type,
    format: 'Premier',
    set: 'QQL',
    country: 'Testland',
    date: DateTime.fromISO('2026-01-01'),
    meleeLink: `https://melee.gg/Tournament/View/level-${Date.now()}-${seq}`,
    location: 'Nowhere',
    players: 16,
    structure: '4 Rounds Swiss',
  })
}

test.group('Event levels', () => {
  test('"this level and above" keeps the tiers ranked at or over it', async ({
    client,
    assert,
  }) => {
    const pq = await tournament('Planetary Qualifier')
    const sq = await tournament('Sector Qualifier')
    const rc = await tournament('Regional Championship')
    await tournament('Store Showdown')
    await tournament('A Type Nobody Ranked')

    const response = await client.get('/api/v1/tournaments').qs({
      perPage: 50,
      q: encodeListQuery({
        filters: [
          { field: 'set', operator: 'eq', value: 'QQL' },
          { field: 'level', operator: 'eq', value: 'Planetary Qualifier' },
        ],
        sort: [],
      }),
    })
    response.assertStatus(200)
    const ids = (response.body().data as { id: number }[]).map((row) => row.id).sort()
    assert.deepEqual(ids, [pq.id, sq.id, rc.id].sort())
  })

  test('the ladder is kept by whoever holds the permission', async ({ client, assert }) => {
    const reader = await User.create({
      fullName: 'Level Reader',
      email: `level-${Date.now()}-${seq++}@example.com`,
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })
    const refused = await client.get('/api/v1/event-levels').loginAs(reader)
    refused.assertStatus(403)

    const admin = await Role.findByOrFail('slug', 'admin')
    reader.roleId = admin.id
    await reader.save()

    const saved = await client
      .put('/api/v1/event-levels')
      .json({ levels: [{ type: 'A Type Nobody Ranked', rank: 45 }] })
      .loginAs(reader)
    saved.assertStatus(200)
    const row = (saved.body().data as { type: string; rank: number | null }[]).find(
      (level) => level.type === 'A Type Nobody Ranked'
    )
    assert.equal(row?.rank, 45)
  })
})
