import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import FormatChange from '#models/format_change'
import responseCache from '#services/response_cache_service'
import { encodeListQuery } from '#constants/list_query'
import { PERMISSION_SLUGS } from '#constants/permissions'

const LIST = '/api/v1/format-changes'
const CATALOG = '/api/v1/cards/sets'

/** Written straight to the database, the way a fix run by hand would be: nothing hears it. */
function recordQuietly(cardName: string) {
  return FormatChange.create({
    format: 'Premier',
    effectiveOn: DateTime.fromISO('2026-09-03'),
    kind: 'suspension',
    cardName,
  })
}

function listsCard(body: { data: unknown }, cardName: string) {
  return (body.data as { cardName: string }[]).some((row) => row.cardName === cardName)
}

test.group('Response cache', (group) => {
  group.each.setup(() => {
    responseCache.enabled = true
    responseCache.clear()

    return () => {
      responseCache.clear()
      responseCache.enabled = false
    }
  })

  test('a second identical read is served from the cache', async ({ client, assert }) => {
    const first = await client.get(LIST)
    first.assertStatus(200)
    first.assertHeader('x-response-cache', 'miss')

    await recordQuietly('Cached Away')
    const second = await client.get(LIST)

    second.assertStatus(200)
    second.assertHeader('x-response-cache', 'hit')
    second.assertHeader('content-type', 'application/json; charset=utf-8')
    assert.deepEqual(second.body(), first.body())
    assert.isFalse(listsCard(second.body(), 'Cached Away'))
  })

  test('a save by a signed-in reader empties it', async ({ client, assert }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE)
    await client.get(LIST)

    const saved = await client
      .post(LIST)
      .json({
        format: 'Premier',
        effectiveOn: '2026-09-04',
        kind: 'suspension',
        cardName: 'Saved Now',
      })
      .loginAs(user)
    saved.assertStatus(200)

    const after = await client.get(LIST)
    after.assertHeader('x-response-cache', 'miss')
    assert.isTrue(listsCard(after.body(), 'Saved Now'))
  })

  test('a signed-in reader changing a filter leaves it as it was', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE)
    await client.get(LIST)

    const q = encodeListQuery({
      filters: [{ field: 'format', operator: 'eq', value: 'Premier' }],
      sort: [],
    })
    const saved = await client.put('/api/v1/account/scope').json({ q }).loginAs(user)
    saved.assertStatus(200)

    const after = await client.get(LIST)
    after.assertHeader('x-response-cache', 'hit')
  })

  test('a refused save leaves it as it was', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE)
    await client.get(LIST)

    const refused = await client.post(LIST).json({ format: 'Premier' }).loginAs(user)
    refused.assertStatus(422)

    const after = await client.get(LIST)
    after.assertHeader('x-response-cache', 'hit')
  })

  test('a shared route serves a signed-in reader what a guest computed', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    await client.get(LIST)

    const signedIn = await client.get(LIST).loginAs(user)
    signedIn.assertHeader('x-response-cache', 'hit')
    // Still private to the browser: only the server knows the route is shared.
    signedIn.assertHeader('cache-control', 'private, no-store')
  })

  test('the catalog never serves one reader what another computed', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    await client.get(CATALOG)

    const signedIn = await client.get(CATALOG).loginAs(user)
    signedIn.assertHeader('x-response-cache', 'miss')

    const guestAgain = await client.get(CATALOG)
    guestAgain.assertHeader('x-response-cache', 'hit')
  })

  test('each language keeps its own answer', async ({ client }) => {
    await client.get(LIST).header('x-locale', 'it')

    const english = await client.get(LIST).header('x-locale', 'en')
    english.assertHeader('x-response-cache', 'miss')
  })

  test('an error is not kept', async ({ client }) => {
    const missing = await client.get(`${LIST}/999999999`)
    missing.assertStatus(404)

    const again = await client.get(`${LIST}/999999999`)
    again.assertStatus(404)
    again.assertHeader('x-response-cache', 'miss')
  })
})
