import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Organizer from '#models/organizer'
import OrganizerEmail from '#models/organizer_email'
import Tournament from '#models/tournament'
import JobRun from '#models/job_run'
import { PERMISSION_SLUGS } from '#constants/permissions'

const WRITE = PERMISSION_SLUGS.ORGANIZERS_WRITE_TO

let seq = 0

async function sentMessage() {
  const organizer = await Organizer.create({
    meleeId: 700000 + seq++,
    name: 'Shop',
    email: 'shop@example.test',
    links: [],
  })

  const ids: number[] = []
  for (const date of ['2026-06-01', '2026-06-08']) {
    const tournament = await Tournament.create({
      type: 'Planetary Qualifier',
      players: 20,
      set: 'ASH',
      date: DateTime.fromISO(date),
      location: 'Test',
      structure: '5 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${600000 + seq++}`,
      country: 'Italy',
      format: 'Premier',
      organizerId: organizer.id,
    })
    ids.push(tournament.id)
  }

  const sent = await OrganizerEmail.create({
    organizerId: organizer.id,
    toAddress: 'shop@example.test',
    locale: 'it',
    subject: 'Classifica finale su Melee',
    body: 'testo',
    tournamentIds: ids,
    sentAt: DateTime.now(),
  })

  return { organizer, sent }
}

test.group('Esito della richiesta', () => {
  test('un no viene registrato e non lancia niente', async ({ client, assert }) => {
    const { organizer, sent } = await sentMessage()
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'no' })
      .loginAs(user)

    response.assertStatus(200)
    assert.equal(response.body().data.outcome, 'no')
    assert.isNull(response.body().data.reimportJobId)
  })

  test('un sì fa partire il reimport dei soli eventi chiesti', async ({ client, assert }) => {
    const { organizer, sent } = await sentMessage()
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'yes' })
      .loginAs(user)

    response.assertStatus(200)
    const jobId = response.body().data.reimportJobId
    assert.isNotNull(jobId)

    const run = await JobRun.findByOrFail('jobId', jobId)
    const payload = run.payload as Record<string, string>

    // La finestra copre gli eventi del messaggio, e solo quelli.
    assert.equal(payload.dateFrom, '2026-06-01')
    assert.equal(payload.dateTo, '2026-06-08')
    assert.lengthOf(payload.targetMeleeLinks.split(','), 2)
  })

  test('un secondo sì non lancia un secondo import', async ({ client, assert }) => {
    const { organizer, sent } = await sentMessage()
    const user = await createUserWithPermission(WRITE)
    const url = `/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`

    const first = await client.post(url).json({ outcome: 'yes' }).loginAs(user)
    const second = await client.post(url).json({ outcome: 'yes' }).loginAs(user)

    // Lo stesso job, non un secondo: due import degli stessi giorni sono lavoro
    // doppio che finisce nello stesso posto.
    type Answer = { data: { reimportJobId: string | null } }
    assert.equal(
      (second.body() as Answer).data.reimportJobId,
      (first.body() as Answer).data.reimportJobId
    )
  })

  test('serve il permesso di scrittura', async ({ client }) => {
    const { organizer, sent } = await sentMessage()
    const user = await createUserWithPermission(PERMISSION_SLUGS.ORGANIZERS_CONTACT)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'yes' })
      .loginAs(user)

    response.assertStatus(403)
  })

  test('un esito che non esiste viene rifiutato', async ({ client }) => {
    const { organizer, sent } = await sentMessage()
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'forse' })
      .loginAs(user)

    response.assertStatus(422)
  })
})
