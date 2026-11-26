import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import { createUserWithPermission } from './helpers.js'
import Card from '#models/card'
import FormatChange from '#models/format_change'
import Tournament from '#models/tournament'
import FormatChangeSeeder from '#database/seeders/format_change_seeder'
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

  /**
   * The printing, not only its id: the announcement writes "Cad Bane" and the
   * catalog holds several, so without the subtitle and the type nothing can be
   * drawn for it.
   */
  test('a change carries the card it resolved to', async ({ client, assert }) => {
    const card = await Card.query().where('set', 'ASH').where('number', '11').firstOrFail()
    const row = await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-09-02'),
      kind: 'suspension',
      cardName: 'Cad Bane',
      cardId: card.id,
    })

    const listed = await client.get('/api/v1/format-changes')
    const found = (listed.body().data as { id: number; card: { subtitle: string } | null }[]).find(
      (entry) => entry.id === row.id
    )

    assert.equal(found?.card?.subtitle, 'Still Faster than You')
  })

  /**
   * `resolve` refuses an ambiguous name on purpose, and most of these names are
   * ambiguous - so re-resolving on every save would throw away the printing the
   * seeder identified by set and number, the first time somebody fixed a typo.
   */
  test('editing the note does not unlink the card', async ({ client, assert }) => {
    const user = await createUserWithPermission(MANAGE)
    const card = await Card.query().where('set', 'ASH').where('number', '11').firstOrFail()
    const row = await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-09-03'),
      kind: 'suspension',
      cardName: 'Cad Bane',
      cardId: card.id,
    })

    const updated = await client
      .put(`/api/v1/format-changes/${row.id}`)
      .json({ note: 'reworded' })
      .loginAs(user)

    updated.assertStatus(200)
    await row.refresh()
    assert.equal(row.cardId, card.id)
  })

  test('renaming the card to something ambiguous drops the link', async ({ client, assert }) => {
    const user = await createUserWithPermission(MANAGE)
    const card = await Card.query().where('set', 'ASH').where('number', '11').firstOrFail()
    const row = await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-09-04'),
      kind: 'suspension',
      cardName: 'Cad Bane',
      cardId: card.id,
    })

    const updated = await client
      .put(`/api/v1/format-changes/${row.id}`)
      .json({ cardName: 'Boba Fett' })
      .loginAs(user)

    updated.assertStatus(200)
    await row.refresh()
    // Four leaders answer to that name; guessing one would be a fact invented.
    assert.isNull(row.cardId)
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

    // The first stretch was opened by the set, not by a change; what tells the
    // two halves apart is the card that opened the second.
    assert.isNull(own[0].openedBy)
    assert.include(own[1].openedBy ?? '', 'Some Card')
  })

  test('a set that joins the pool mid-set cuts it like a suspension does', async ({
    client,
    assert,
  }) => {
    await events(['2026-06-01', '2026-06-20', '2026-07-01'])
    await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-06-10'),
      kind: 'suspension',
      cardName: 'Some Card',
    })
    await FormatChange.create({
      format: 'Premier',
      effectiveOn: DateTime.fromISO('2026-06-25'),
      kind: 'release',
      cardName: 'Test Expansion',
    })

    const own = await periodsOf(client)

    assert.lengthOf(own, 3)
    assert.equal(own[1].from, '2026-06-10')
    assert.equal(own[1].to, '2026-06-24')
    assert.equal(own[2].from, '2026-06-25')
    assert.include(own[2].openedBy ?? '', 'Test Expansion')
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
    assert.include(own[1].openedBy ?? '', 'First Card')
    assert.include(own[1].openedBy ?? '', 'Second Card')
  })

  test('the last stretch of a format is open; the ones a change closed are not', async ({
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

    // Read over the whole format rather than over this set: which stretch is
    // still running is a fact about the format, and the development database
    // this runs against holds real sets newer than the one seeded here.
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    const response = await client.get('/api/v1/tournaments/facets').loginAs(user)
    const premier = (response.body().data.periods as FormatPeriod[]).filter(
      (row) => row.format === 'Premier'
    )

    const latest = premier.reduce((newest, row) => (row.from > newest.from ? row : newest))
    assert.deepEqual(
      premier.filter((row) => row.open).map((row) => row.from),
      [latest.from],
      'exactly one stretch of a format is open, and it is the last one'
    )

    // The half a change closed is not one of them: both its dates are facts.
    const own = premier.filter((row) => row.set === 'TST')
    assert.lengthOf(own, 2)
    assert.isFalse(own[0].open)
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

  test('a corrected date leaves no cut at the old one after the next seed', async ({ assert }) => {
    for (const format of ['Premier', 'Eternal']) {
      await FormatChange.firstOrCreate(
        { format, effectiveOn: DateTime.fromISO('2026-11-20'), cardName: 'Icons 2027 Edition' },
        { kind: 'release' }
      )
    }

    await new FormatChangeSeeder(db.connection()).run()

    const icons = await FormatChange.query().where('card_name', 'Icons 2027 Edition')
    assert.sameMembers(
      icons.map((row) => `${row.format} ${row.effectiveOn.toISODate()}`),
      ['Premier 2026-11-27', 'Eternal 2026-11-27']
    )
  })
})
