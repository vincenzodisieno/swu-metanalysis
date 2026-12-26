import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import responseCache from '#services/response_cache_service'
import cacheRefresher from '#services/cache_refresher_service'

export default class TransactionMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const trx = await db.transaction()

    try {
      await transactionService.runWithTrx(trx, () => next())
    } catch (error) {
      await trx.rollback()
      throw error
    }

    if (ctx.response.getStatus() >= 400) {
      await trx.rollback()
      return
    }

    await trx.commit()
    if (isSignedInWrite(ctx)) forgetWhatChanged(ctx)
  }
}

/**
 * Whether this request may have changed what a page shows.
 *
 * Every write a page reads back needs an account: an edit in the admin, a copy
 * added to a collection. The anonymous ones - logging in, signing up, reading a
 * Karabast export - store nothing a page shows, and letting them empty the cache
 * would let anyone make every visitor wait for a recomputation, on demand.
 */
function isSignedInWrite(ctx: HttpContext) {
  const method = ctx.request.method()
  const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS'
  return isWrite && Boolean(ctx.auth?.user)
}

/**
 * An edit in the admin may show on any page. What a reader keeps for themselves - their
 * collection, their lists, the filters to find again next time - shows only to them, and
 * must not make everybody else wait for the standings to be computed again.
 */
function forgetWhatChanged(ctx: HttpContext) {
  const [group] = ctx.request.url().replace('/api/v1/', '').split('/')
  if (READERS_OWN.has(group)) {
    responseCache.forgetAccounts()
    return
  }

  const asked = responseCache.recentQuestions()
  responseCache.clear()
  cacheRefresher.refresh(asked)
}

/** The route groups that only write what belongs to whoever is signed in. */
const READERS_OWN = new Set([
  'account',
  'auth',
  'collection',
  'decks',
  'feedback',
  'following',
  'loans',
  'saved-decks',
  'social',
  'usage',
  'wishlist',
])
