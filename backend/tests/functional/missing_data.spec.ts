import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Tournament from '#models/tournament'
import Player from '#models/player'
import Entry from '#models/entry'
import DeckCard from '#models/deck_card'
import JobRun from '#models/job_run'
import { PERMISSION_SLUGS } from '#constants/permissions'

let seq = 0

/**
 * Three entries that are incomplete in three different ways, so the page has to
 * tell them apart rather than counting one number.
 */
async function day(date: string) {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 20,
    set: 'ASH',
    date: DateTime.fromISO(date),
    location: 'Test',
    structure: '5 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${500000 + seq++}`,
    country: 'Italy',
    format: 'Premier',
  })

  const entry = async (decklistUrl: string | null, withCards: boolean) => {
    const player = await Player.create({ name: `Player ${seq++}` })
    const row = await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Sabine Wren',
      baseName: 'Energy Conversion Lab',
      decklistUrl,
      rank: 1,
    })
    if (withCards) {
      await DeckCard.create({ entryId: row.id, name: 'Vanquish', quantity: 3, zone: 'main' })
    }
    return row
  }

  await entry('https://melee.gg/Decklist/View/broken', false) // link, nessuna carta
  await entry('https://melee.gg/Decklist/View/fine', true) // importata
  await entry(null, false) // mai pubblicata

  return tournament
}

test.group('Dati mancanti', () => {
  test('serve il permesso sui job', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get('/api/v1/missing-data').loginAs(user)

    response.assertStatus(403)
  })

  test('conta separatamente le tre cause', async ({ client, assert }) => {
    await day('2026-06-01')
    const user = await createUserWithPermission(PERMISSION_SLUGS.JOBS_VIEW)

    const response = await client.get('/api/v1/missing-data').loginAs(user)

    response.assertStatus(200)
    const body = response.body() as {
      data: { brokenDecklists: number; neverPublished: number; withoutStandings: number }
      days: { date: string; entries: number; meleeLinks: string[] }[]
    }

    // Una recuperabile, una mai pubblicata, e nessuna delle due è l'altra.
    assert.isAtLeast(body.data.brokenDecklists, 1)
    assert.isAtLeast(body.data.neverPublished, 1)

    const own = body.days.find((row) => row.date === '2026-06-01')
    assert.equal(own?.entries, 1)
    assert.lengthOf(own?.meleeLinks ?? [], 1)
  })

  test('riparare un giorno lancia un import di quei soli tornei', async ({ client, assert }) => {
    const tournament = await day('2026-06-02')
    const user = await createUserWithPermission(PERMISSION_SLUGS.JOBS_VIEW)

    const response = await client
      .post('/api/v1/missing-data/repair')
      .json({ date: '2026-06-02' })
      .loginAs(user)

    response.assertStatus(200)
    const { jobId } = (response.body() as { data: { jobId: string } }).data

    const run = await JobRun.findByOrFail('jobId', jobId)
    const payload = run.payload as Record<string, string>

    assert.equal(payload.dateFrom, '2026-06-02')
    assert.equal(payload.dateTo, '2026-06-02')
    assert.include(payload.targetMeleeLinks, tournament.meleeLink)
  })

  test('un giorno senza niente da riparare viene rifiutato', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.JOBS_VIEW)

    const response = await client
      .post('/api/v1/missing-data/repair')
      .json({ date: '2020-01-01' })
      .loginAs(user)

    // Non un job vuoto: dire "fatto" senza aver fatto niente è peggio di dire di no.
    response.assertStatus(422)
  })
})
