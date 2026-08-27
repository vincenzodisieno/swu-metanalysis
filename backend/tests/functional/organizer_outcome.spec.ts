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

async function sentMessage(dates: string[] = ['2026-06-01', '2026-06-08']) {
  const organizer = await Organizer.create({
    meleeId: 700000 + seq++,
    name: 'Shop',
    email: 'shop@example.test',
    links: [],
  })

  const ids: number[] = []
  const links: string[] = []
  for (const date of dates) {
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
    links.push(tournament.meleeLink)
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

  return { organizer, sent, links }
}

/** The queued imports that name any of these tournaments. */
async function jobsFor(links: string[]) {
  const runs = await JobRun.query().orderBy('id', 'desc').limit(60)

  return runs.filter((run) => {
    const targets = (run.payload as Record<string, string>).targetMeleeLinks
    return !!targets && targets.split(',').some((link) => links.includes(link))
  })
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
    const { organizer, sent, links } = await sentMessage()
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'yes' })
      .loginAs(user)

    response.assertStatus(200)
    assert.isNotNull(response.body().data.reimportJobId)

    // Un job per giornata: l'import cammina i giorni tra le sue due date, e una
    // finestra che va dal primo evento all'ultimo setaccerebbe tutti quelli in
    // mezzo per arrivare ai due che servono.
    const jobs = await jobsFor(links)
    assert.lengthOf(jobs, 2)

    for (const job of jobs) {
      const payload = job.payload as Record<string, string>
      assert.equal(payload.dateFrom, payload.dateTo)
      assert.lengthOf(payload.targetMeleeLinks.split(','), 1)
    }

    assert.deepEqual(jobs.map((job) => (job.payload as Record<string, string>).dateFrom).sort(), [
      '2026-06-01',
      '2026-06-08',
    ])
  })

  test('due eventi lontani vengono comunque accodati', async ({ client, assert }) => {
    // Sette mesi separano questi due, ben oltre i 120 giorni che l'import
    // accetta come finestra: chiesti in un job solo veniva rifiutato in partenza
    // con "Date range spans 218 days", e il sì dell'organizzatore non produceva
    // nessun reimport.
    const { organizer, sent, links } = await sentMessage(['2026-01-17', '2026-08-22'])
    const user = await createUserWithPermission(WRITE)

    const response = await client
      .post(`/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`)
      .json({ outcome: 'yes' })
      .loginAs(user)

    response.assertStatus(200)

    const jobs = await jobsFor(links)
    assert.lengthOf(jobs, 2)

    for (const job of jobs) {
      const payload = job.payload as Record<string, string>
      assert.equal(payload.dateFrom, payload.dateTo)
    }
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

  test('se il reimport è fallito, un altro sì lo rilancia', async ({ client, assert }) => {
    const { organizer, sent, links } = await sentMessage()
    const user = await createUserWithPermission(WRITE)
    const url = `/api/v1/organizers/${organizer.id}/emails/${sent.id}/outcome`

    const first = await client.post(url).json({ outcome: 'yes' }).loginAs(user)
    const jobId = (first.body() as { data: { reimportJobId: string } }).data.reimportJobId

    const run = await JobRun.findByOrFail('jobId', jobId)
    run.status = 'failed'
    await run.save()

    const before = await jobsFor(links)
    const second = await client.post(url).json({ outcome: 'yes' }).loginAs(user)

    second.assertStatus(200)
    // Un import che non è mai andato lascia la risposta dell'organizzatore
    // inevasa, e questo pulsante è l'unico modo di richiederlo.
    const after = await jobsFor(links)
    assert.isAbove(after.length, before.length)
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
