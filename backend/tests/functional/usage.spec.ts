import { test } from '@japa/runner'
import { createUserWithPermission } from './helpers.js'
import UsageEvent from '#models/usage_event'
import responseCache from '#services/response_cache_service'
import type { UsageReport } from '#managers/usage_manager'
import { PERMISSION_SLUGS } from '#constants/permissions'

const USAGE = '/api/v1/usage'
const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0'

const visit = (...events: Record<string, string>[]) => ({
  device: 'phone',
  locale: 'it',
  events,
})
const VIEW = { name: 'view', route: '/meta', path: '/meta' }

test.group('Usage', () => {
  test('writes down what a page sends, under a name that says nothing', async ({
    client,
    assert,
  }) => {
    const response = await client.post(USAGE).header('user-agent', BROWSER).json(visit(VIEW))
    response.assertStatus(204)

    const event = await UsageEvent.query().orderBy('id', 'desc').firstOrFail()
    assert.equal(event.route, '/meta')
    assert.equal(event.audience, 'visitor')
    assert.match(event.visitor, /^[0-9a-f]{32}$/)
  })

  test('two readers are two, one reader is one', async ({ client, assert }) => {
    const before = await lastId()
    await client.post(USAGE).header('user-agent', BROWSER).json(visit(VIEW))
    await client.post(USAGE).header('user-agent', BROWSER).json(visit(VIEW))
    await client.post(USAGE).header('user-agent', `${BROWSER} other`).json(visit(VIEW))

    const events = await UsageEvent.query().where('id', '>', before)
    assert.equal(new Set(events.map((event) => event.visitor)).size, 2)
  })

  test('robots are not readers', async ({ client, assert }) => {
    const before = await lastId()
    await client.post(USAGE).header('user-agent', 'Googlebot/2.1').json(visit(VIEW))
    assert.equal(await lastId(), before)
  })

  test('whoever runs the site is counted apart', async ({ client, assert }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USAGE_VIEW)
    const response = await client
      .post(USAGE)
      .header('user-agent', BROWSER)
      .json(visit(VIEW))
      .loginAs(user)
    response.assertStatus(204)

    const event = await UsageEvent.query().orderBy('id', 'desc').firstOrFail()
    assert.equal(event.audience, 'admin')
  })

  test('refuses an event nobody declared', async ({ client }) => {
    const response = await client.post(USAGE).json(visit({ name: 'slow_request' }))
    response.assertStatus(422)
  })

  test('a signed-in reader turning pages does not empty the cache', async ({ client }) => {
    responseCache.enabled = true
    responseCache.clear()
    try {
      const user = await createUserWithPermission(PERMISSION_SLUGS.USAGE_VIEW)
      await client.get('/api/v1/cards/sets')
      await client.post(USAGE).header('user-agent', BROWSER).json(visit(VIEW)).loginAs(user)

      const again = await client.get('/api/v1/cards/sets')
      again.assertHeader('x-response-cache', 'hit')
    } finally {
      responseCache.clear()
      responseCache.enabled = false
    }
  })

  test('the report asks for the permission', async ({ client }) => {
    const user = await createUserWithPermission('unrelated.permission')

    const anonymous = await client.get(USAGE)
    const member = await client.get(USAGE).loginAs(user)

    anonymous.assertStatus(401)
    member.assertStatus(403)
  })

  test('the report counts pages, readers and searches that found nothing', async ({
    client,
    assert,
  }) => {
    await UsageEvent.query().delete()
    const user = await createUserWithPermission(PERMISSION_SLUGS.USAGE_VIEW)
    await client
      .post(USAGE)
      .header('user-agent', BROWSER)
      .json(
        visit(
          VIEW,
          { name: 'view', route: '/players/[id]', path: '/players/7' },
          { name: 'search_empty', detail: 'Jar Jar' }
        )
      )
    await client.post(USAGE).header('user-agent', `${BROWSER} other`).json(visit(VIEW))

    const response = await client.get(USAGE).qs({ days: 7, audience: 'visitor' }).loginAs(user)
    response.assertStatus(200)
    const report = (response.body() as { data: UsageReport }).data

    assert.lengthOf(report.days, 7, 'the empty days are there too')
    assert.deepEqual(report.totals, { visitors: 2, views: 3, phone: 100 })
    assert.deepEqual(report.previous, { visitors: 0, views: 0, phone: 0 })
    assert.deepEqual(report.pages[0], { route: '/meta', views: 2, visitors: 2 })
    assert.deepEqual(report.addresses, [{ path: '/players/7', views: 1, visitors: 1 }])
    assert.deepEqual(report.emptySearches, [{ text: 'jar jar', times: 1 }])
  })
})

async function lastId(): Promise<number> {
  const last = await UsageEvent.query().orderBy('id', 'desc').first()
  return Number(last?.id ?? 0)
}
