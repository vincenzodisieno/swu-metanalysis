import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'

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
