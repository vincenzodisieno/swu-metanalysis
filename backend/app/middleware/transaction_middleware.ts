import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'

/**
 * Wraps every matched request in a single DB transaction, committed on
 * success (status < 400) and rolled back on error or a >=400 response.
 * Registered first in the router middleware stack so the whole request
 * - including named middleware and the controller - runs inside it.
 */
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
    } else {
      await trx.commit()
    }
  }
}
