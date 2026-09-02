import { LoanSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import CollectionItem from '#models/collection_item'
import User from '#models/user'

export default class Loan extends LoanSchema {
  @belongsTo(() => CollectionItem)
  declare collectionItem: BelongsTo<typeof CollectionItem>

  @belongsTo(() => User, { foreignKey: 'lenderId' })
  declare lender: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'borrowerId' })
  declare borrower: BelongsTo<typeof User>

  /** Out of the owner's hands, which is the only state worth a name. */
  get open(): boolean {
    return this.returnedAt === null
  }
}

export const LOAN_READ_FIELDS = [
  'id',
  'collectionItemId',
  'lenderId',
  'borrowerId',
  'quantity',
  'note',
  'lentAt',
  'returnedAt',
  'open',
] as const
