import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Organizer from '#models/organizer'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import { PERMISSION_SLUGS } from '#constants/permissions'

let seq = 0

/**
 * A name of its own per run, so the list can be narrowed to it.
 *
 * Asking for a page of every organiser and looking for one in it worked only
 * while the archive was small: against a copy of production the row is pages
 * down, and the test failed for a reason that had nothing to do with what it
 * checks. `search` is the filter this list offers, and it takes the name.
 */
const shopName = () => `Test Comics ${Date.now()}${seq}`

async function shopWithEvents(name: string) {
  const organizer = await Organizer.create({
    meleeId: 900000 + seq++,
    name,
    email: 'info@testcomics.example',
    links: ['https://discord.gg/testcomics'],
  })

  const event = async (date: string, placed: boolean) => {
    const tournament = await Tournament.create({
      type: 'Planetary Qualifier',
      players: 20,
      set: 'ASH',
      date: DateTime.fromISO(date),
      location: 'Test',
      structure: '5 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-${seq++}`,
      country: 'Italy',
      format: 'Premier',
      organizerId: organizer.id,
    })
    const player = await Player.create({ name: `Player ${seq++}` })
    await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Sabine Wren',
      baseName: 'Energy Conversion Lab',
      rank: placed ? 1 : null,
    })
  }

  await event('2026-06-01', true)
  await event('2026-07-01', false)

  return organizer
}

test.group('Organizers', () => {
  test('the list counts their events and the ones still missing standings', async ({
    client,
    assert,
  }) => {
    const name = shopName()
    const organizer = await shopWithEvents(name)
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client
      .get('/api/v1/organizers')
      .qs({ perPage: 100, search: name })
      .loginAs(user)

    response.assertStatus(200)
    const rows = response.body().data as {
      id: number
      name: string
      email?: string
      tournaments: number
      withoutStandings: number
    }[]
    const row = rows.find((candidate) => candidate.id === organizer.id)

    assert.equal(row?.tournaments, 2)
    assert.equal(row?.withoutStandings, 1)
  })

  test('the public list carries no addresses at all', async ({ client, assert }) => {
    await shopWithEvents(shopName())
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get('/api/v1/organizers').qs({ perPage: 100 }).loginAs(user)

    // Not "the field is empty" - the word must not be in the payload, or a later
    // reader of this code will assume it is safe to add back.
    assert.notInclude(JSON.stringify(response.body()), 'info@testcomics.example')
  })

  test('the summary says how far back their events go', async ({ client, assert }) => {
    const organizer = await shopWithEvents(shopName())
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get(`/api/v1/organizers/${organizer.id}`).loginAs(user)

    response.assertStatus(200)
    const summary = response.body().summary
    assert.equal(summary.tournaments, 2)
    assert.equal(summary.players, 40)
    assert.equal(summary.firstEvent, '2026-06-01')
    assert.equal(summary.lastEvent, '2026-07-01')
    assert.equal(summary.withoutStandings, 1)
  })

  test('the address needs its own permission, not merely a login', async ({ client }) => {
    const organizer = await shopWithEvents(shopName())
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/contact`).loginAs(user)

    response.assertStatus(403)
  })

  test('with the permission the address comes back', async ({ client, assert }) => {
    const organizer = await shopWithEvents(shopName())
    const user = await createUserWithPermission(PERMISSION_SLUGS.ORGANIZERS_CONTACT)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/contact`).loginAs(user)

    response.assertStatus(200)
    assert.equal(response.body().data.email, 'info@testcomics.example')
    assert.deepEqual(response.body().data.links, ['https://discord.gg/testcomics'])
  })
})
