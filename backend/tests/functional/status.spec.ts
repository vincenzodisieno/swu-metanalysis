import { test } from '@japa/runner'
import { randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import JobRun from '#models/job_run'
import type { StatusReport } from '#managers/status_manager'

async function run(jobName: string, status: 'completed' | 'failed', hoursAgo: number) {
  const finishedAt = DateTime.now().minus({ hours: hoursAgo })
  await JobRun.create({
    jobId: randomUUID(),
    jobName,
    queue: 'default',
    status,
    attempt: 1,
    error: status === 'failed' ? 'connect ECONNREFUSED /srv/secret/path' : null,
    payload: { targetMeleeLinks: 'https://melee.gg/Tournament/View/private' },
    startedAt: finishedAt.minus({ minutes: 1 }),
    finishedAt,
  })
}

test.group('Status', () => {
  test('answers without a session, and is never cached', async ({ client, assert }) => {
    const response = await client.get('/api/v1/status')

    response.assertStatus(200)
    assert.equal(response.header('cache-control'), 'no-store')

    const { data } = response.body() as { data: StatusReport }
    assert.isNumber(data.database.latencyMs)
    assert.isNumber(data.unresolvedCards)
    assert.isArray(data.jobs)
  })

  test('a job whose latest run failed is failing', async ({ client, assert }) => {
    await run('StatusBroken', 'completed', 3)
    await run('StatusBroken', 'failed', 1)
    await run('StatusRecovered', 'failed', 3)
    await run('StatusRecovered', 'completed', 1)

    const response = await client.get('/api/v1/status')
    const { data } = response.body() as { data: StatusReport }
    const byName = new Map(data.jobs.map((job) => [job.name, job]))

    assert.isTrue(byName.get('StatusBroken')?.failing)
    assert.isFalse(byName.get('StatusRecovered')?.failing)
    assert.isNotNull(byName.get('StatusBroken')?.lastSuccessAt)
  })

  test('says that a job failed, not why', async ({ client, assert }) => {
    await run('StatusLeaky', 'failed', 1)

    const response = await client.get('/api/v1/status')
    const text = response.text()

    assert.include(text, 'StatusLeaky')
    assert.notInclude(text, 'secret')
    assert.notInclude(text, 'melee.gg')
  })
})
