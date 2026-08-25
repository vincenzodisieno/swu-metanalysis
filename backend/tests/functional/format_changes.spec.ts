import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import FormatChange from '#models/format_change'
import Tournament from '#models/tournament'
import type { ApiClient } from '@japa/api-client'
import type { FormatPeriod } from '#constants/format_changes'
import { PERMISSION_SLUGS } from '#constants/permissions'

const MANAGE = PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE

const change = (extra: Record<string, unknown> = {}) => ({
  format: 'Premier',
  effectiveOn: '2026-09-01',
  kind: 'suspension',
  cardName: 'Cad Bane',
  ...extra,
})

test.group('Format changes', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.post('/api/v1/format-changes').json(change())

    response.assertStatus(401)
  })

  test('requires the permission, not merely a login', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.post('/api/v1/format-changes').json(change()).loginAs(user)

    response.assertStatus(403)
  })

  test('records a change and reads it back', async ({ client, assert }) => {
    const user = await createUserWithPermission(MANAGE)

    const created = await client.post('/api/v1/format-changes').json(change()).loginAs(user)
    created.assertStatus(200)

    // `data` is one row here and a list on the index below. The generated types
    // describe both shapes at once, so each side says which of the two it reads.
    const row = created.body().data as { cardName: string; kind: string }
    assert.equal(row.cardName, 'Cad Bane')
    assert.equal(row.kind, 'suspension')

    const listed = await client.get('/api/v1/format-changes').loginAs(user)
    listed.assertStatus(200)
    const rows = listed.body().data as { cardName: string }[]
    assert.isTrue(rows.some((entry) => entry.cardName === 'Cad Bane'))
  })

  test('refuses a kind the game does not have', async ({ client }) => {
    const user = await createUserWithPermission(MANAGE)

    const response = await client
      .post('/api/v1/format-changes')
      .json(change({ kind: 'forbidden' }))
      .loginAs(user)

    response.assertStatus(422)
  })

  test('refuses a timestamp where a calendar day belongs', async ({ client }) => {
    const user = await createUserWithPermission(MANAGE)

    const response = await client
      .post('/api/v1/format-changes')
      .json(change({ effectiveOn: '2026-09-01T10:00:00Z' }))
      .loginAs(user)

    // A period boundary is a day. Accepting a clock would let the same change
    // fall on either side of itself depending on the reader's timezone.
    response.assertStatus(422)
  })
})

test.group('Format periods', () => {
  /** One set played over a stretch long enough for a change to land inside it. */
  async function events(dates: string[]) {
    for (const [index, date] of dates.entries()) {
      await Tournament.create({
        type: 'Planetary Qualifier',
        players: 20,
        set: 'TST',
        date: DateTime.fromISO(date),
        location: 'Test',
        structure: '4 Rounds Swiss',
        meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-${index}`,
        country: 'Italy',
        format: 'Premier',
      })
    }
  }

  /** Through the endpoint the filter bar reads, not the manager behind it. */
  async function periodsOf(client: ApiClient) {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    const response = await client.get('/api/v1/tournaments/facets').loginAs(user)
    response.assertStatus(200)
    return (response.body().data.periods as FormatPeriod[]).filter((row) => row.set === 'TST')
  }

  test('a set nobody changed is one period', async ({ client, assert }) => {
    await events(['2026-06-01', '2026-07-01'])

    const own = await periodsOf(client)

    assert.lengthOf(own, 1)
    assert.equal(own[0].from, '2026-06-01')
    assert.equal(own[0].to, '2026-07-01')
  })

  test('a change inside the set cuts it in two, the day before and the day of', async ({
    client,
    assert,
  }) => {
    await events(['2026-06-01', '2026-07-01'])
    await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-06-15'),
      kind: 'suspension',
      cardName: 'Some Card',
    })

    const own = await periodsOf(client)

    assert.lengthOf(own, 2)
    assert.equal(own[0].from, '2026-06-01')
    // The last day under the old pool, not the day the change landed.
    assert.equal(own[0].to, '2026-06-14')
    assert.equal(own[1].from, '2026-06-15')
    assert.equal(own[1].to, '2026-07-01')

    // The set is not in the label: by the time this picker is offered, the
    // reader has already chosen the set. What tells the two halves apart is what
    // opened the second one.
    assert.equal(own[0].label, '2026-06-01 → 2026-06-14')
    assert.include(own[1].label, 'Some Card')
  })

  test('one announcement that took several cards names them all', async ({ client, assert }) => {
    await events(['2026-06-01', '2026-07-01'])
    for (const card of ['First Card', 'Second Card']) {
      await FormatChange.create({
        format: 'Premier',
        effectiveOn: DateTime.fromISO('2026-06-15'),
        kind: 'suspension',
        cardName: card,
      })
    }

    const own = await periodsOf(client)

    assert.lengthOf(own, 2)
    assert.include(own[1].label, 'First Card')
    assert.include(own[1].label, 'Second Card')
  })

  test("another format's change leaves this one whole", async ({ client, assert }) => {
    await events(['2026-06-01', '2026-07-01'])
    await FormatChange.create({
      format: 'Eternal',
      effectiveOn: DateTime.fromISO('2026-06-15'),
      kind: 'suspension',
      cardName: 'Some Card',
    })

    const own = await periodsOf(client)

    assert.lengthOf(own, 1)
  })
})
