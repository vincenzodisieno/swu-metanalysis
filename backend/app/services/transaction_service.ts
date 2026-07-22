import { AsyncLocalStorage } from 'node:async_hooks'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

const transactionStorage = new AsyncLocalStorage<TransactionClientContract>()

/**
 * Gives managers access to the request-scoped transaction opened by
 * TransactionMiddleware, without threading it through every call.
 * getTransaction() throws outside a request unless the caller wraps
 * itself with runWithTrx() first (e.g. seeders, ace commands).
 */
class TransactionService {
  runWithTrx<T>(trx: TransactionClientContract, callback: () => Promise<T> | T): Promise<T> | T {
    return transactionStorage.run(trx, callback)
  }

  getTransaction(): TransactionClientContract {
    const trx = transactionStorage.getStore()
    if (!trx) {
      throw new Error('No active transaction found. Are you using the transaction middleware?')
    }
    return trx
  }

  getTransactionOrNull(): TransactionClientContract | null {
    return transactionStorage.getStore() ?? null
  }
}

export default new TransactionService()
