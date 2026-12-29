import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import ErrorReport from '#models/error_report'
import errorReports from '#services/error_report_service'
import { PERMISSION_SLUGS } from '#constants/permissions'

const ERRORS = '/api/v1/usage/errors'

const inBrowser = (message: string, route = '/meta') => ({ source: 'browser', message, route })
const reports = () => ErrorReport.query().orderBy('id')

test.group('Error reports', (group) => {
  group.each.setup(async () => {
    await ErrorReport.query().delete()
  })

  test('the same problem with other numbers is one row, counted', async ({ client, assert }) => {
    for (const id of [41, 42]) {
      const response = await client.post(ERRORS).json(inBrowser(`TypeError: no card ${id}`))
      response.assertStatus(204)
    }

    const [report, ...others] = await reports()
    assert.lengthOf(others, 0)
    assert.equal(report.occurrences, 2)
    assert.equal(report.message, 'TypeError: no card 42', 'the last one is the one to read')
  })

  test('another page or another message is another problem', async ({ client, assert }) => {
    await client.post(ERRORS).json(inBrowser('TypeError: x'))
    await client.post(ERRORS).json(inBrowser('TypeError: x', '/players/[id]'))
    await client.post(ERRORS).json(inBrowser('TypeError: y'))

    assert.lengthOf(await reports(), 3)
  })

  test("a browser's chatter is not a problem", async ({ client, assert }) => {
    await client.post(ERRORS).json(inBrowser('ResizeObserver loop limit exceeded'))
    await client.post(ERRORS).json(inBrowser('Script error.'))
    await client.post(ERRORS).json(inBrowser("ReferenceError: Can't find variable: __firefox__"))
    await client.post(ERRORS).json(inBrowser('Error: postMessage: Java object is gone'))

    assert.lengthOf(await reports(), 0)
  })

  test('nor is a page that broke for a crawler', async ({ client, assert }) => {
    const broken = inBrowser("TypeError: Cannot read properties of undefined (reading 'call')")
    const crawler = 'Mozilla/5.0 Chrome/159.0 (compatible; meta-webindexer/1.1)'
    await client.post(ERRORS).header('user-agent', crawler).json(broken)
    assert.lengthOf(await reports(), 0)

    await client.post(ERRORS).header('user-agent', 'Mozilla/5.0 Firefox/140.0').json(broken)
    assert.lengthOf(await reports(), 1)
  })

  test('closed and seen again, it is open and news once more', async ({ client, assert }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USAGE_VIEW)
    await client.post(ERRORS).json(inBrowser('TypeError: x'))
    const [report] = await reports()
    await report.merge({ announcedAt: DateTime.now() }).save()

    const closed = await client.put(`${ERRORS}/${report.id}/resolve`).loginAs(user)
    closed.assertStatus(200)
    const open = await client.get(ERRORS).loginAs(user)
    assert.lengthOf((open.body() as { data: unknown[] }).data, 0)

    await client.post(ERRORS).json(inBrowser('TypeError: x'))
    await report.refresh()
    assert.isNull(report.resolvedAt)
    assert.isNull(report.announcedAt)
  })

  test('the API writes down its failures and not its refusals', async ({ assert }) => {
    const ctx = contextOf('/api/v1/meta/deck-scores', '/api/v1/meta/deck-scores')

    await errorReports.recordApiError(Object.assign(new Error('gone'), { status: 404 }), ctx)
    assert.lengthOf(await reports(), 0)

    await errorReports.recordApiError(new Error('connection lost'), ctx)
    const [report] = await reports()
    assert.equal(report.source, 'api')
    assert.equal(report.message, 'Error: connection lost')
  })

  test('an address that carries a token is not written down', async ({ assert }) => {
    const ctx = contextOf('/api/v1/decks/shared/:token', '/api/v1/decks/shared/s3cret')

    await errorReports.recordApiError(new Error('connection lost'), ctx)

    const [report] = await reports()
    assert.equal(report.path, '/api/v1/decks/shared/:token')
  })

  test('the list asks for the permission', async ({ client }) => {
    const response = await client.get(ERRORS)
    response.assertStatus(401)
  })
})

/** As much of a request as the service reads. */
function contextOf(pattern: string, url: string) {
  return {
    route: { pattern },
    request: { method: () => 'GET', url: () => url, header: () => 'Firefox' },
  } as unknown as Parameters<typeof errorReports.recordApiError>[1]
}
