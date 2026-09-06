import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import JobManager from '#managers/job_manager'
import JobRun from '#models/job_run'
import { IMPORT_MELEE_KEY } from '#constants/jobs'

/**
 * The suite must not be able to start real work.
 *
 * The queue driver writes through its own connection, so a row it inserts is
 * not part of the transaction each test is rolled back with. A worker running
 * beside the suite - which is what `pnpm dev` starts - then picks that row up
 * and performs it: the melee import holds a browser and scrapes the live site,
 * and a handful of functional tests asserting that a request queues an import
 * had it scraping melee dozens of times for real.
 *
 * Counted rather than asserted empty: the table belongs to the development
 * database, so what matters is that the suite adds nothing to it.
 */
test.group('Queue isolation', () => {
  test('dispatching queues a run to look at and no work to do', async ({ assert }) => {
    const before = await db.from('queue_jobs').count('* as total').first()

    const { jobId } = await new JobManager().dispatch(IMPORT_MELEE_KEY, {
      dateFrom: '2026-06-01',
      dateTo: '2026-06-01',
    })

    const after = await db.from('queue_jobs').count('* as total').first()
    assert.equal(Number(after?.total ?? 0), Number(before?.total ?? 0))

    // The record the UI and the tests read is still written, and rolls back
    // with the rest because it goes through Lucid.
    const run = await JobRun.findBy('job_id', jobId)
    assert.isNotNull(run)
    assert.equal(run?.status, 'queued')
  })
})
