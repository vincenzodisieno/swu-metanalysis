import { test } from '@japa/runner'
import { ResponseCache, type StoredResponse } from '#services/response_cache_service'

const MINUTE = 60_000
const MB = 1024 * 1024

function answer(body: string): StoredResponse {
  return { body: Buffer.from(body), storedAt: 0 }
}

/** An answer of the given size, to fill the budget without caring what it says. */
function answerOf(bytes: number): StoredResponse {
  return { body: Buffer.alloc(bytes), storedAt: 0 }
}

/** A computation the test finishes by hand, to look at the cache while it runs. */
function deferred() {
  let finish!: (value: StoredResponse | null) => void
  let fail!: (error: Error) => void
  const promise = new Promise<StoredResponse | null>((resolve, reject) => {
    finish = resolve
    fail = reject
  })
  return { promise, finish, fail }
}

test.group('ResponseCache', () => {
  test('keeps an answer for a quarter of an hour', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill('a', async () => answer('{"n":1}'))

    assert.equal(cache.get('a', 15 * MINUTE)?.body.toString(), '{"n":1}')
    assert.isNull(cache.get('a', 15 * MINUTE + 1))
    // Once expired it is gone, not merely skipped.
    assert.isNull(cache.get('a', 0))
  })

  test('does not keep what nobody could serve', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill('a', async () => null)

    assert.isNull(cache.get('a', 0))
  })

  test('clearing forgets every answer', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill('a', async () => answer('1'))
    await cache.fill('b', async () => answer('2'))

    cache.clear()

    assert.isNull(cache.get('a', 0))
    assert.isNull(cache.get('b', 0))
  })

  /**
   * The case the generation exists for: a page read just before an import ended
   * finishes computing just after, and must not be served for the next quarter
   * of an hour with the old numbers.
   */
  test('drops an answer computed while the data changed', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()

    const filling = cache.fill('a', () => running.promise)
    cache.clear()
    running.finish(answer('old'))
    await filling

    assert.isNull(cache.get('a', 0))
  })

  test('a second request for the same key waits for the first one', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()
    let computations = 0

    const filling = cache.fill('a', () => {
      computations += 1
      return running.promise
    })
    const waiting = cache.waitFor('a')
    running.finish(answer('shared'))

    const shared = await waiting
    assert.equal(shared?.body.toString(), 'shared')
    await filling
    assert.equal(computations, 1)
  })

  test('nothing to wait for once the first request has failed', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()

    const filling = cache.fill('a', () => running.promise)
    const waiting = cache.waitFor('a')
    running.fail(new Error('query failed'))

    await assert.rejects(() => filling, 'query failed')
    assert.isNull(await waiting)
    assert.isNull(await cache.waitFor('a'))
  })

  test('an answer too big for the budget is not kept', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill('huge', async () => answerOf(17 * MB))

    assert.isNull(cache.get('huge', 0))
  })

  test('past the budget, the answer read longest ago goes first', async ({ assert }) => {
    const cache = new ResponseCache()
    // Eight answers of 8 MB fill the 64 MB budget exactly.
    for (let index = 1; index <= 8; index++) {
      await cache.fill(`k${index}`, async () => answerOf(8 * MB))
    }

    // Read again, so it is no longer the oldest: the second one is.
    cache.get('k1', 0)
    await cache.fill('k9', async () => answerOf(8 * MB))

    assert.isNotNull(cache.get('k1', 0))
    assert.isNull(cache.get('k2', 0))
    assert.isNotNull(cache.get('k9', 0))
  })

  test('what several answers are built from is computed once', async ({ assert }) => {
    const cache = new ResponseCache()
    cache.enabled = true
    let computed = 0
    const rank = () => cache.remember('scores', async () => (computed += 1), 0)

    const together = await Promise.all([rank(), rank()])
    cache.clear()
    const afterImport = await rank()

    assert.deepEqual(together, [1, 1])
    assert.equal(afterImport, 2, 'an import makes it old')
  })

  test('a failed computation is not remembered', async ({ assert }) => {
    const cache = new ResponseCache()
    cache.enabled = true
    await assert.rejects(() =>
      cache.remember('scores', async () => {
        throw new Error('connection lost')
      })
    )

    assert.equal(await cache.remember('scores', async () => 1), 1)
  })
})
