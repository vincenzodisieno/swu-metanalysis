import { DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import type { LucidModel } from '@adonisjs/lucid/types/model'
import type { QueryClientContract } from '@adonisjs/lucid/types/database'
import transactionService from '#services/transaction_service'

export class TransactionalAccessTokensProvider<
  TokenableModel extends LucidModel,
> extends DbAccessTokensProvider<TokenableModel> {
  protected async getDb(): Promise<QueryClientContract> {
    const trx = transactionService.getTransactionOrNull()
    if (trx) return trx
    return super.getDb()
  }
}
