import { test } from '@japa/runner'
import {
  EVERYONE,
  ResponseCache,
  type Question,
  type StoredResponse,
} from '#services/response_cache_service'

const MINUTE = 60_000
const MB = 1024 * 1024

const HOUR = 60 * MINUTE

const about = (url: string, reader = EVERYONE): Question => ({ reader, locale: 'it', url })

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
  test('an answer past its quarter of an hour is served and asked again', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill(about('a'), async () => answer('{"n":1}'))

    const fresh = cache.get(about('a'), 15 * MINUTE)
    assert.equal(fresh?.answer.body.toString(), '{"n":1}')
    assert.isFalse(fresh?.stale)
    assert.isTrue(cache.get(about('a'), 15 * MINUTE + 1)?.stale)
    assert.isNull(cache.get(about('a'), 24 * HOUR + 1))
  })

  test('after an import the old answer lasts only as long as it takes to redo it', async ({
    assert,
  }) => {
    const cache = new ResponseCache()
    await cache.fill(about('a'), async () => answer('before'))
    await cache.fill(about('b'), async () => answer('before'))

    cache.outdate(MINUTE)
    assert.isTrue(cache.get(about('a'), 2 * MINUTE)?.stale)
    await cache.fill(about('a'), async () => answer('after'))

    const redone = cache.get(about('a'), 12 * MINUTE)
    assert.equal(redone?.answer.body.toString(), 'after')
    assert.isFalse(redone?.stale)
    assert.isNull(cache.get(about('b'), 12 * MINUTE), 'nobody redid it, so it is not shown')
  })

  test('what a reader changes of their own touches no shared answer', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill(about('cards', 'user:7'), async () => answer('mine'))
    await cache.fill(about('cards'), async () => answer('shared'))

    cache.forgetAccounts()

    assert.isNull(cache.get(about('cards', 'user:7'), 0))
    assert.isNotNull(cache.get(about('cards'), 0))
  })

  test('the questions to ask again are the ones read lately, never an account’s', async ({
    assert,
  }) => {
    const cache = new ResponseCache()
    await cache.fill(about('old'), async () => answer('1'))
    await cache.fill(about('mine', 'user:7'), async () => answer('2'))
    await cache.fill(about('read'), async () => answer('3'))
    cache.get(about('mine', 'user:7'), 23 * HOUR)
    cache.get(about('read'), 23 * HOUR)

    const urls = cache.recentQuestions(25 * HOUR).map((question) => question.url)
    assert.deepEqual(urls, ['read'])
  })

  test('does not keep what nobody could serve', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill(about('a'), async () => null)

    assert.isNull(cache.get(about('a'), 0))
  })

  test('clearing forgets every answer', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill(about('a'), async () => answer('1'))
    await cache.fill(about('b'), async () => answer('2'))

    cache.clear()

    assert.isNull(cache.get(about('a'), 0))
    assert.isNull(cache.get(about('b'), 0))
  })

  /**
   * The case the generation exists for: a page read just before an import ended
   * finishes computing just after, and must not be served for the next quarter
   * of an hour with the old numbers.
   */
  test('drops an answer computed while the data changed', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()

    const filling = cache.fill(about('a'), () => running.promise)
    cache.clear()
    running.finish(answer('old'))
    await filling

    assert.isNull(cache.get(about('a'), 0))
  })

  test('a second request for the same key waits for the first one', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()
    let computations = 0

    const filling = cache.fill(about('a'), () => {
      computations += 1
      return running.promise
    })
    const waiting = cache.waitFor(about('a'))
    running.finish(answer('shared'))

    const shared = await waiting
    assert.equal(shared?.body.toString(), 'shared')
    await filling
    assert.equal(computations, 1)
  })

  test('nothing to wait for once the first request has failed', async ({ assert }) => {
    const cache = new ResponseCache()
    const running = deferred()

    const filling = cache.fill(about('a'), () => running.promise)
    const waiting = cache.waitFor(about('a'))
    running.fail(new Error('query failed'))

    await assert.rejects(() => filling, 'query failed')
    assert.isNull(await waiting)
    assert.isNull(await cache.waitFor(about('a')))
  })

  test('an answer too big for the budget is not kept', async ({ assert }) => {
    const cache = new ResponseCache()
    await cache.fill(about('huge'), async () => answerOf(17 * MB))

    assert.isNull(cache.get(about('huge'), 0))
  })

  test('past the budget, the answer read longest ago goes first', async ({ assert }) => {
    const cache = new ResponseCache()
    // Eight answers of 8 MB fill the 64 MB budget exactly.
    for (let index = 1; index <= 8; index++) {
      await cache.fill(about(`k${index}`), async () => answerOf(8 * MB))
    }

    // Read again, so it is no longer the oldest: the second one is.
    cache.get(about('k1'), 0)
    await cache.fill(about('k9'), async () => answerOf(8 * MB))

    assert.isNotNull(cache.get(about('k1'), 0))
    assert.isNull(cache.get(about('k2'), 0))
    assert.isNotNull(cache.get(about('k9'), 0))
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
