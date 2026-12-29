import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import responseCache, {
  EVERYONE,
  GUEST,
  type Question,
  type StoredResponse,
} from '#services/response_cache_service'
import cacheRefresher from '#services/cache_refresher_service'
import localeService from '#services/locale_service'

/**
 * How long a browser may reuse a public answer.
 *
 * The data behind these routes changes when an import finishes, which is once a
 * day outside a tournament weekend - not once a request. A minute is invisible to
 * a reader, and `stale-while-revalidate` lets a browser show what it has while it
 * fetches the new answer. The answers themselves are kept on the server too, see
 * response_cache_service: these headers only spare the browser the round trip.
 */
const MAX_AGE = 60
const STALE_WHILE_REVALIDATE = 300

type PublicCacheOptions = {
  /**
   * The answer is the same whoever asks, so one computed for a guest is served to
   * a signed-in reader and back. Only for routes that never read the session: the
   * catalog, which counts the reader's own copies, must not be one of them.
   */
  shared?: boolean
}

/**
 * Applied to the public routes only, and only to reads.
 *
 * These endpoints answer a question the URL asks in full - the scope travels in
 * `q` - so an answer is a function of the address, the language and, unless the
 * route is `shared`, who is asking. The server cache keys on exactly that, so an
 * answer that depends on the reader only ever goes back to that reader. The
 * public header is withheld from a request that carries a session for the same
 * reason: a cache outside the server cannot tell which routes are shared.
 */
export default class PublicCacheMiddleware {
  async handle(ctx: HttpContext, next: NextFn, options: PublicCacheOptions = {}) {
    if (isCacheableRead(ctx)) {
      await answerThroughCache(ctx, next, questionOf(ctx, options))
    } else {
      await next()
    }

    setBrowserCacheHeaders(ctx)
  }
}

async function answerThroughCache(ctx: HttpContext, next: NextFn, question: Question) {
  if (!cacheRefresher.isRefreshing(ctx)) {
    const kept = responseCache.get(question)
    const answer = kept?.answer ?? (await responseCache.waitFor(question))
    if (answer) {
      replay(ctx, answer)
      ctx.response.header('x-response-cache', 'hit')
      if (kept?.stale) cacheRefresher.refresh([question])
      return
    }
  }

  await responseCache.fill(question, async () => {
    await next()
    const computed = capture(ctx)
    // Sent as the bytes just kept, so AdonisJS does not serialise the same
    // answer a second time, and a miss and a hit are the same bytes.
    if (computed) replay(ctx, computed)
    return computed
  })
  ctx.response.header('x-response-cache', 'miss')
}

function isCacheableRead(ctx: HttpContext) {
  return responseCache.enabled && ctx.request.method() === 'GET'
}

function questionOf(ctx: HttpContext, options: PublicCacheOptions): Question {
  return {
    reader: readerKey(ctx, options),
    locale: localeService.get(),
    url: ctx.request.url(true),
  }
}

function readerKey(ctx: HttpContext, options: PublicCacheOptions) {
  if (options.shared) return EVERYONE
  if (ctx.auth?.user) return `user:${ctx.auth.user.id}`
  return GUEST
}

/** What the route answered, if it is a successful JSON answer worth keeping. */
function capture(ctx: HttpContext): StoredResponse | null {
  if (ctx.response.getStatus() !== 200) return null

  const body = ctx.response.getBody()
  if (!isJsonBody(body)) return null

  // The answer has already gone out fine; a body that will not serialise again
  // is simply not kept, rather than turned into an error here.
  let json: string
  try {
    json = JSON.stringify(body)
  } catch {
    return null
  }

  return { body: Buffer.from(json), storedAt: Date.now() }
}

/**
 * The bodies AdonisJS itself would send as JSON: any object but the few it writes
 * as bytes or text. Replaying anything else as JSON would change the answer.
 */
function isJsonBody(body: unknown): body is object {
  if (body === null || typeof body !== 'object') return false
  if (body instanceof Uint8Array || body instanceof Date || body instanceof RegExp) return false
  return true
}

function replay(ctx: HttpContext, stored: StoredResponse) {
  ctx.response.header('content-type', 'application/json; charset=utf-8')
  ctx.response.status(200).send(stored.body)
}

function setBrowserCacheHeaders(ctx: HttpContext) {
  const isRead = ctx.request.method() === 'GET'
  const isSuccess = ctx.response.getStatus() < 400
  const isAnonymous = !ctx.auth?.user

  if (!isRead || !isSuccess || !isAnonymous) {
    ctx.response.header('cache-control', 'private, no-store')
    return
  }

  ctx.response.header(
    'cache-control',
    `public, max-age=${MAX_AGE}, stale-while-revalidate=${STALE_WHILE_REVALIDATE}`
  )
  ctx.response.header('vary', 'X-Locale, X-Site-Version, Accept-Language')
}
