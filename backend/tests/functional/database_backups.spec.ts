import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import env from '#start/env'
import SendSiteReport from '#jobs/send_site_report'
import DatabaseBackup from '#models/database_backup'

const WEBHOOK = 'DISCORD_ADMIN_WEBHOOK_URL'
const NOT_COPIED = 'il database non è stato copiato'

test.group('Database copies in the morning report', (group) => {
  let channel: ReturnType<typeof listenToDiscord>

  group.each.setup(async () => {
    await DatabaseBackup.query().delete()
    channel = listenToDiscord()
    return () => channel.close()
  })

  test('last night went well: not a word about it', async ({ assert }) => {
    await copiedHoursAgo(4)

    await new SendSiteReport().perform()

    assert.notInclude(channel.text(), NOT_COPIED)
  })

  test('last night is missing: the report says it', async ({ assert }) => {
    await copiedHoursAgo(28)

    await new SendSiteReport().perform()

    assert.include(channel.text(), NOT_COPIED)
    assert.include(channel.text(), "l'ultima copia è del")
  })

  test('there was never a copy: the report says that too', async ({ assert }) => {
    await new SendSiteReport().perform()

    assert.include(channel.text(), 'non ne esiste nessuna copia')
  })
})

function copiedHoursAgo(hours: number) {
  return DatabaseBackup.create({ finishedAt: DateTime.now().minus({ hours }) })
}

/** Stands in for Discord, and keeps what the report would have posted there. */
function listenToDiscord() {
  const bodies: string[] = []
  const originalFetch = globalThis.fetch
  const originalWebhook = env.get(WEBHOOK)

  env.set(WEBHOOK, 'https://discord.test/api/webhooks/1/report')
  globalThis.fetch = (async (_address: string, init: RequestInit) => {
    bodies.push(String(init.body))
    return new Response(null, { status: 204 })
  }) as typeof fetch

  return {
    text: () => bodies.join('\n'),
    close: () => {
      globalThis.fetch = originalFetch
      env.set(WEBHOOK, originalWebhook as string)
      // `env.set` of undefined leaves the word "undefined" behind, which reads as a webhook.
      if (originalWebhook === undefined) delete process.env[WEBHOOK]
    },
  }
}
