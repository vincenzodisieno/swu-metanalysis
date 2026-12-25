import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import Tournament from '#models/tournament'
import UpcomingManager from '#managers/upcoming_manager'
import UpcomingTournament from '#models/upcoming_tournament'
import { weekStart, weekendOf, nextWeek } from '#constants/weeks'

const SOURCE = 'https://example.invalid/upcoming'

let seq = 0

const thisWeek = () => weekendOf(weekStart(DateTime.now().toISODate() as string))
const weekAfter = () => weekendOf(nextWeek(weekStart(DateTime.now().toISODate() as string)))

const announcement = (date: string, name: string, extra: Record<string, unknown> = {}) => ({
  date,
  name,
  format: 'Premier',
  city: `Town ${seq++}`,
  country: 'Nowhere',
  players: null,
  meleeLink: null,
  infoUrl: null,
  ...extra,
})

/**
 * A manager called straight from a test has no request around it, so nothing
 * has opened the transaction it reads from the store. Committed rather than
 * rolled back, so the rows are there for the HTTP call that follows - it is a
 * savepoint inside the suite's own global transaction either way.
 */
async function seeded<T>(work: () => Promise<T>): Promise<T> {
  const trx = await db.transaction()
  try {
    const result = await transactionService.runWithTrx(trx, work)
    await trx.commit()
    return result
  } catch (error) {
    await trx.rollback()
    throw error
  }
}

test.group('Announced events', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/tournaments/upcoming')

    response.assertStatus(200)
  })

  test('always answers with one bucket per week ahead, empty or not', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/api/v1/tournaments/upcoming').qs({ weeks: 3 })

    response.assertStatus(200)
    const weeks = response.body().data as { week: string; weekend: string }[]

    assert.lengthOf(weeks, 3)
    // Mondays, in order, and each named after its own Saturday.
    for (const week of weeks) assert.equal(week.weekend, weekendOf(week.week))
    assert.deepEqual(
      [...weeks].sort((a, b) => a.week.localeCompare(b.week)),
      weeks
    )
  })

  test('files an announcement under the week its day falls in', async ({ client, assert }) => {
    await seeded(() =>
      new UpcomingManager().replace(
        [announcement(thisWeek(), `Near ${seq}`), announcement(weekAfter(), `Far ${seq}`)],
        SOURCE
      )
    )

    const response = await client.get('/api/v1/tournaments/upcoming')
    const weeks = response.body().data as { weekend: string; events: { name: string }[] }[]

    const near = weeks.find((week) => week.weekend === thisWeek())
    const far = weeks.find((week) => week.weekend === weekAfter())

    assert.isTrue(near?.events.some((event) => event.name.startsWith('Near')))
    assert.isTrue(far?.events.some((event) => event.name.startsWith('Far')))
    assert.isFalse(near?.events.some((event) => event.name.startsWith('Far')))
  })

  test('marks an announcement whose event we have already imported', async ({ client, assert }) => {
    const day = thisWeek()
    const link = `https://melee.gg/Tournament/View/${970000 + seq++}`

    await Tournament.create({
      type: 'Planetary Qualifier',
      players: 10,
      set: 'ASH',
      date: DateTime.fromISO(day),
      location: 'Imported Town',
      structure: '4 Rounds Swiss',
      meleeLink: link,
      country: 'Nowhere',
      format: 'Premier',
    })

    const name = `Matched ${seq++}`
    await seeded(() =>
      new UpcomingManager().replace(
        [announcement(day, name, { meleeLink: link, city: 'Imported Town' })],
        SOURCE
      )
    )

    const response = await client.get('/api/v1/tournaments/upcoming')
    const weeks = response.body().data as { events: { name: string; imported: boolean }[] }[]
    const found = weeks.flatMap((week) => week.events).find((event) => event.name === name)

    assert.isTrue(found?.imported)
  })

  test('without a link, matches the event by its day and its town', async ({ client, assert }) => {
    const day = thisWeek()
    await Tournament.create({
      type: 'Planetary Qualifier',
      players: 10,
      set: 'ASH',
      date: DateTime.fromISO(day),
      location: 'Some Shop, Linkless Town',
      structure: '4 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${970000 + seq++}`,
      country: 'Nowhere',
      format: 'Premier',
    })
    const played = `Played ${seq++}`
    const nameless = `Nameless ${seq++}`
    await seeded(() =>
      new UpcomingManager().replace(
        [
          announcement(day, played, { city: 'Linkless Town' }),
          announcement(day, nameless, { city: '' }),
        ],
        SOURCE
      )
    )

    const events = await eventsOf(client)

    assert.isTrue(events.find((event) => event.name === played)?.imported)
    assert.isFalse(events.find((event) => event.name === nameless)?.imported)
  })

  test('reads the format off the end of the tier', async ({ client, assert }) => {
    const day = thisWeek()
    const premier = `Premier ${seq++}`
    const limited = `Limited ${seq++}`
    await seeded(() =>
      new UpcomingManager().replace(
        [
          announcement(day, premier, { format: 'Planetary Qualifier' }),
          announcement(day, limited, { format: 'Planetary Qualifier Limited' }),
        ],
        SOURCE
      )
    )

    const forPremier = await eventsOf(client, 'Premier')
    const forLimited = await eventsOf(client, 'Limited')

    assert.include(forPremier.find((event) => event.name === premier) ?? {}, {
      format: 'Premier',
      tier: 'Planetary Qualifier',
    })
    assert.isUndefined(forPremier.find((event) => event.name === limited))
    assert.equal(forLimited.find((event) => event.name === limited)?.tier, 'Planetary Qualifier')
  })

  /**
   * The half that makes the calendar trustworthy: the source has no tombstones,
   * so an event that left the listing has to leave the table with it.
   */
  test('drops an announcement that has left the listing', async ({ assert }) => {
    const manager = new UpcomingManager()
    const day = thisWeek()
    const kept = `Kept ${seq++}`
    const cancelled = `Cancelled ${seq++}`

    await seeded(() =>
      manager.replace([announcement(day, kept), announcement(day, cancelled)], SOURCE)
    )
    const second = await seeded(() => manager.replace([announcement(day, kept)], SOURCE))

    assert.equal(second.saved, 1)
    assert.isAbove(second.removed, 0)
    assert.isNull(await UpcomingTournament.findBy('name', cancelled))
    assert.isNotNull(await UpcomingTournament.findBy('name', kept))
  })

  test('leaves the days it did not read alone', async ({ assert }) => {
    const manager = new UpcomingManager()
    const outside = `Outside ${seq++}`

    await seeded(() => manager.replace([announcement(weekAfter(), outside)], SOURCE))
    await seeded(() => manager.replace([announcement(thisWeek(), `Inside ${seq++}`)], SOURCE))

    assert.isNotNull(await UpcomingTournament.findBy('name', outside))
  })
})

type Announced = { name: string; format: string; tier: string; imported: boolean }

async function eventsOf(client: ApiClient, format?: string) {
  const filters = format ? [{ field: 'format', operator: 'eq', value: format }] : []
  const response = await client
    .get('/api/v1/tournaments/upcoming')
    .qs({ q: JSON.stringify({ filters, sort: [] }) })
  response.assertStatus(200)
  return (response.body().data as { events: Announced[] }[]).flatMap((week) => week.events)
}
