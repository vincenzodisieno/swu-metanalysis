import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * How long a public answer may be reused.
 *
 * The data behind these routes changes when an import finishes, which is once a
 * day outside a tournament weekend - not once a request. A minute of shared
 * caching is therefore invisible to a reader and is the difference between one
 * query per visitor and one query per minute, which is what makes opening the
 * site to everybody affordable.
 *
 * `stale-while-revalidate` is the part that matters on the weekend: past the
 * minute a cache may still hand over what it has while it fetches the new
 * answer, so nobody waits for the query and nobody sees a stale number for long.
 */
const MAX_AGE = 60
const STALE_WHILE_REVALIDATE = 300

/**
 * Applied to the public routes only, and only to reads.
 *
 * Two things make this safe. These endpoints answer a question the URL asks in
 * full - the scope travels in `q` - so the response is a function of the
 * address rather than of who is asking. And the header is withheld from a
 * request that carries a session, because a shared cache must never hold
 * something served to one account: today no public route answers differently
 * for a signed-in reader, but the day one does, this is the line that has to
 * have been there already.
 *
 * `Vary: X-Locale` because the card names come back in the reader's language,
 * which is the one thing about these answers that is not in the URL.
 */
export default class PublicCacheMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    await next()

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
    ctx.response.header('vary', 'X-Locale, Accept-Language')
  }
}
