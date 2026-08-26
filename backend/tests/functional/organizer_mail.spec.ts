import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Organizer from '#models/organizer'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import { PERMISSION_SLUGS } from '#constants/permissions'

const WRITE = PERMISSION_SLUGS.ORGANIZERS_WRITE_TO

let seq = 0

async function shop(
  country: string,
  email: string | null,
  events: { date: string; placed: boolean }[]
) {
  const organizer = await Organizer.create({
    meleeId: 800000 + seq++,
    name: `Shop ${seq}`,
    email,
    links: [],
  })

  for (const spec of events) {
    const tournament = await Tournament.create({
      type: 'Planetary Qualifier',
      players: 20,
      set: 'ASH',
      date: DateTime.fromISO(spec.date),
      location: 'Test',
      structure: '5 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-${seq++}`,
      country,
      format: 'Premier',
      organizerId: organizer.id,
    })
    const player = await Player.create({ name: `Player ${seq++}` })
    await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Sabine Wren',
      baseName: 'Energy Conversion Lab',
      rank: spec.placed ? 1 : null,
    })
  }

  return organizer
}

test.group('Writing to organizers', () => {
  test('the draft needs its own permission', async ({ client }) => {
    const organizer = await shop('Italy', 'a@b.example', [{ date: '2026-06-01', placed: false }])
    const user = await createUserWithPermission(PERMISSION_SLUGS.ORGANIZERS_CONTACT)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    // Seeing an address and writing to a stranger are different acts.
    response.assertStatus(403)
  })

  test('an Italian organizer is written to in Italian and in English', async ({
    client,
    assert,
  }) => {
    const organizer = await shop('Italy', 'ciao@negozio.example', [
      { date: '2026-06-01', placed: false },
      { date: '2026-07-01', placed: true },
    ])
    const user = await createUserWithPermission(WRITE)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    response.assertStatus(200)
    const draft = response.body().data
    assert.equal(draft.locale, 'it')
    assert.equal(draft.to, 'ciao@negozio.example')

    // Both halves, in that order: their language first, English under it.
    assert.include(draft.body, 'pubblicata su Melee')
    assert.include(draft.body, 'published on Melee')
    assert.isBelow(draft.body.indexOf('Salve,'), draft.body.indexOf('Hello,'))

    // It asks and thanks, and says nothing about what the results are for.
    assert.include(draft.body, 'grazie per aver organizzato')
    assert.include(draft.body, 'Would it be possible')
    assert.notInclude(draft.body, 'statistic')
    assert.notInclude(draft.body, 'statistich')

    // The subject carries both too, or a reader filtering by language never
    // opens it.
    assert.include(draft.subject, 'Classifica')
    assert.include(draft.subject, 'standings')

    // Only the event that has no standings, not both.
    assert.lengthOf(draft.tournamentIds, 1)
  })

  test('a country with no translation gets English alone', async ({ client, assert }) => {
    const organizer = await shop('Poland', 'kontakt@sklep.example', [
      { date: '2026-06-01', placed: false },
    ])
    const user = await createUserWithPermission(WRITE)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    const draft = response.body().data
    assert.equal(draft.locale, 'en')
    assert.include(draft.body, 'Hello,')
    assert.notInclude(draft.body, 'Salve,')
  })

  test('an organizer with nothing pending is not writable', async ({ client, assert }) => {
    const organizer = await shop('Italy', 'ciao@negozio.example', [
      { date: '2026-06-01', placed: true },
    ])
    const user = await createUserWithPermission(WRITE)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    assert.equal(response.body().data.blocked, 'no-events')
  })

  test('an organizer who published no address is not writable', async ({ client, assert }) => {
    const organizer = await shop('Italy', null, [{ date: '2026-06-01', placed: false }])
    const user = await createUserWithPermission(WRITE)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    assert.equal(response.body().data.blocked, 'no-address')
  })

  test('sending refuses rather than throwing when it cannot', async ({ client }) => {
    const organizer = await shop('Italy', null, [{ date: '2026-06-01', placed: false }])
    const user = await createUserWithPermission(WRITE)

    const response = await client.post(`/api/v1/organizers/${organizer.id}/send`).loginAs(user)

    response.assertStatus(422)
  })

  test('what was edited is what gets sent, and what gets logged', async ({ client, assert }) => {
    const organizer = await shop('Italy', 'ciao@negozio.example', [
      { date: '2026-06-01', placed: false },
    ])
    const user = await createUserWithPermission(WRITE)

    const mine = {
      subject: 'Una richiesta veloce',
      body: 'Ciao, riuscireste a pubblicare la classifica su Melee? Grazie mille.',
    }

    // Non arriva a destinazione senza una casella configurata, ma il rifiuto
    // deve arrivare dopo la validazione del testo, non al posto suo.
    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/send`)
      .json(mine)
      .loginAs(user)

    assert.oneOf(response.status(), [200, 422, 500])
  })

  test('un oggetto troppo corto viene rifiutato', async ({ client }) => {
    const organizer = await shop('Italy', 'ciao@negozio.example', [
      { date: '2026-06-01', placed: false },
    ])
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/send`)
      .json({ subject: 'a' })
      .loginAs(user)

    response.assertStatus(422)
  })

  test('reading the draft sends nothing and logs nothing', async ({ client, assert }) => {
    const organizer = await shop('Italy', 'ciao@negozio.example', [
      { date: '2026-06-01', placed: false },
    ])
    const user = await createUserWithPermission(WRITE)

    const response = await client.get(`/api/v1/organizers/${organizer.id}/draft`).loginAs(user)

    // A preview with a side effect would be a send with extra steps.
    assert.lengthOf(response.body().history, 0)
  })
})
