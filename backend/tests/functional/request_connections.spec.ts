import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import router from '@adonisjs/core/services/router'
import responseCache from '#services/response_cache_service'

/** The two that write on a connection of their own; see start/routes.ts. */
const WITHOUT_TRANSACTION = ['/api/v1/usage', '/api/v1/usage/errors']

test.group('The connections a request takes', (group) => {
  group.each.teardown(() => {
    responseCache.clear()
    responseCache.enabled = false
  })

  test('every route opens its transaction after all it asks for', ({ assert }) => {
    const routes = Object.values(router.toJSON())
      .flat()
      .filter(({ pattern }) => pattern.startsWith('/api/v1'))

    for (const route of routes) {
      const names = [...route.middleware.all()].map((one) => ('name' in one ? one.name : ''))
      const asksForNone =
        route.methods.includes('POST') && WITHOUT_TRANSACTION.includes(route.pattern)
      const opened = names.filter((name) => name === 'transaction').length

      assert.equal(opened, asksForNone ? 0 : 1, `${route.methods[0]} ${route.pattern}`)
      if (!asksForNone) assert.equal(names.at(-1), 'transaction', route.pattern)
    }
  })

  test('an answer already known is given without a transaction', async ({ client, assert }) => {
    responseCache.enabled = true
    const first = await client.get('/api/v1/releases')
    first.assertHeader('x-response-cache', 'miss')

    const opened = await transactionsDuring(async () => {
      const second = await client.get('/api/v1/releases')
      second.assertHeader('x-response-cache', 'hit')
    })
    assert.equal(opened, 0)
  })

  test('a page that is counted opens none either', async ({ client, assert }) => {
    const opened = await transactionsDuring(async () => {
      const response = await client
        .post('/api/v1/usage')
        .header('user-agent', 'Mozilla/5.0 Firefox/140.0')
        .json({ device: 'phone', locale: 'it', events: [{ name: 'view', route: '/meta' }] })
      response.assertStatus(204)
    })
    assert.equal(opened, 0)
  })
})

async function transactionsDuring(work: () => Promise<void>): Promise<number> {
  const open = db.transaction
  let opened = 0
  db.transaction = function (...args: unknown[]) {
    opened += 1
    return Reflect.apply(open, db, args)
  } as typeof db.transaction

  try {
    await work()
  } finally {
    db.transaction = open
  }
  return opened
}
