import { test } from '@japa/runner'
import { randomUUID } from 'node:crypto'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import JobRun from '#models/job_run'
import jobAlerts from '#services/job_alert_service'

const WEBHOOK = 'DISCORD_ADMIN_WEBHOOK_URL'

type Post = { embeds: { title: string }[] }

/**
 * Discord, as far as the sweep can tell: every post is recorded, and answered
 * with whatever status the test chose.
 */
function stubDiscord(status = 204) {
  const posts: Post[] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    posts.push(JSON.parse(String(init.body)))
    return new Response(null, { status })
  }) as typeof fetch
  return { posts, restore: () => (globalThis.fetch = original) }
}

/**
 * `env.set(key, undefined)` would leave the string "undefined" in
 * `process.env`, which `env.get` reads as a configured webhook.
 */
function setWebhook(value: string | undefined) {
  env.set(WEBHOOK, value as string)
  if (value === undefined) delete process.env[WEBHOOK]
}

async function failedRun(finishedAgo: { minutes?: number; days?: number }, jobName: string) {
  const finishedAt = DateTime.now().minus(finishedAgo)
  return JobRun.create({
    jobId: randomUUID(),
    jobName,
    queue: 'default',
    status: 'failed',
    attempt: 1,
    payload: null,
    error: 'boom',
    startedAt: finishedAt.minus({ minutes: 1 }),
    finishedAt,
  })
}

const titles = (posts: Post[]) => posts.flatMap((post) => post.embeds.map((embed) => embed.title))

test.group('Job alerts', (group) => {
  let original: string | undefined
  let discord: ReturnType<typeof stubDiscord>

  group.each.setup(async () => {
    original = env.get(WEBHOOK)
    setWebhook('https://discord.test/api/webhooks/1/alerts')
    discord = stubDiscord()
    // Whatever the development database already holds is not this test's news.
    await db.from('job_runs').whereNull('alerted_at').update({ alerted_at: DateTime.now().toSQL() })

    return () => {
      discord.restore()
      setWebhook(original)
    }
  })

  test('posts a failed run once, however many sweeps see it', async ({ assert }) => {
    const run = await failedRun({ minutes: 5 }, 'AlertOnce')

    assert.equal(await jobAlerts.sweep(), 1)
    assert.equal(await jobAlerts.sweep(), 0)

    assert.deepEqual(titles(discord.posts), ['AlertOnce non è riuscito'])
    await run.refresh()
    assert.isNotNull(run.alertedAt)
  })

  test('leaves completed runs and old failures alone', async ({ assert }) => {
    await failedRun({ days: 2 }, 'AlertTooOld')
    await JobRun.create({
      jobId: randomUUID(),
      jobName: 'AlertCompleted',
      queue: 'default',
      status: 'completed',
      attempt: 1,
      startedAt: DateTime.now().minus({ minutes: 2 }),
      finishedAt: DateTime.now().minus({ minutes: 1 }),
    })

    assert.equal(await jobAlerts.sweep(), 0)
    assert.lengthOf(discord.posts, 0)
  })

  test('hands the run back when Discord refuses it', async ({ assert }) => {
    discord.restore()
    discord = stubDiscord(500)
    const run = await failedRun({ minutes: 5 }, 'AlertRetried')

    assert.equal(await jobAlerts.sweep(), 0)
    await run.refresh()
    assert.isNull(run.alertedAt)

    discord.restore()
    discord = stubDiscord()
    assert.equal(await jobAlerts.sweep(), 1)
    assert.deepEqual(titles(discord.posts), ['AlertRetried non è riuscito'])
  })

  test('claims nothing without a channel', async ({ assert }) => {
    setWebhook(undefined)
    const run = await failedRun({ minutes: 5 }, 'AlertUnconfigured')

    assert.equal(await jobAlerts.sweep(), 0)
    assert.lengthOf(discord.posts, 0)
    await run.refresh()
    assert.isNull(run.alertedAt)
  })

  test('a burst arrives a message at a time, oldest first', async ({ assert }) => {
    for (let minutes = 12; minutes >= 1; minutes--) {
      await failedRun({ minutes }, `AlertBurst${String(13 - minutes).padStart(2, '0')}`)
    }

    assert.equal(await jobAlerts.sweep(), 10)
    assert.equal(await jobAlerts.sweep(), 2)
    assert.equal(await jobAlerts.sweep(), 0)

    assert.lengthOf(discord.posts, 2)
    const sent = titles(discord.posts)
    assert.equal(sent[0], 'AlertBurst01 non è riuscito')
    assert.equal(sent[11], 'AlertBurst12 non è riuscito')
  })
})
