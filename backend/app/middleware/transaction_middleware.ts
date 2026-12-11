import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import responseCache from '#services/response_cache_service'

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
    if (isSignedInWrite(ctx)) responseCache.clear()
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
