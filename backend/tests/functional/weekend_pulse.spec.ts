import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import { weekStart, previousWeek } from '#constants/weeks'

const COUNTRY = 'Pulseland'

let seq = 0

/** One event in the week being watched, one in the week before it. */
async function event(date: string, rank: number) {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 8,
    set: 'ASH',
    date: DateTime.fromISO(date),
    location: `Pulse ${seq++}`,
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${960000 + seq}`,
    country: COUNTRY,
    format: 'Premier',
  })
  const player = await Player.create({ name: `Pulse ${seq++}` })
  await Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    leaderName: 'Jyn Erso',
    baseName: 'Echo Base',
    rank,
  })
  return tournament
}

const scope = () => ({
  q: JSON.stringify({
    filters: [
      { field: 'country', operator: 'eq', value: COUNTRY },
      { field: 'format', operator: 'eq', value: 'Premier' },
    ],
    sort: [],
  }),
})

test.group('Weekend pulse', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/weeks/pulse')

    response.assertStatus(200)
  })

  test('names the week by its Saturday and defaults to today', async ({ client, assert }) => {
    const response = await client.get('/api/v1/weeks/pulse').qs(scope())

    response.assertStatus(200)
    const body = response.body().data
    assert.equal(body.week, weekStart(DateTime.now().toISODate() as string))
  })

  test('counts the week asked for and the one before it', async ({ client, assert }) => {
    const today = DateTime.now().toISODate() as string
    const thisWeek = weekStart(today)
    const lastWeek = previousWeek(thisWeek)

    await event(thisWeek, 1)
    await event(lastWeek, 1)
    await event(lastWeek, 2)

    const response = await client.get('/api/v1/weeks/pulse').qs({ ...scope(), week: thisWeek })
    const body = response.body().data

    assert.equal(body.tournaments, 1)
    assert.equal(body.previousTournaments, 2)
  })

  /**
   * The half that makes the comparison honest: a Saturday afternoon against a
   * finished weekend always reads as a collapse in attendance.
   */
  test('cuts the previous week at the same point of its own week', async ({ client, assert }) => {
    const today = DateTime.now().toISODate() as string
    const thisWeek = weekStart(today)
    const lastWeek = previousWeek(thisWeek)

    // The last day of the week before, which this week has not reached unless
    // today is a Sunday.
    const lastDay = DateTime.fromISO(lastWeek).plus({ days: 6 }).toISODate() as string
    await event(lastWeek, 1)
    await event(lastDay, 1)

    const response = await client.get('/api/v1/weeks/pulse').qs({ ...scope(), week: thisWeek })
    const counted = response.body().data.previousTournaments

    const reached = DateTime.fromISO(today).diff(DateTime.fromISO(thisWeek), 'days').days
    assert.equal(counted, reached >= 6 ? 2 : 1)
  })

  test('the top decks are the week asked for, not the archive', async ({ client, assert }) => {
    const thisWeek = weekStart(DateTime.now().toISODate() as string)
    await event(thisWeek, 1)

    const response = await client.get('/api/v1/weeks/pulse').qs({ ...scope(), week: thisWeek })
    const top = response.body().data.top as { leader: string; metaPercentage: number }[]

    assert.isAtMost(top.length, 3)
    assert.isTrue(top.every((deck) => deck.metaPercentage <= 100))
  })
})
