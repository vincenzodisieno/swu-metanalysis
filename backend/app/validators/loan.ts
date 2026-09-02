import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listLoansValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

/**
 * A borrower is a member, picked by id, or anyone else, written down by name.
 *
 * A member is picked from a list rather than typed as an address, because the
 * point of naming the account is that the borrower can open their own page and
 * see what they are holding. What the list exposes is a name, which is what a
 * member already shows on every deck they register.
 *
 * The name is for the people who will not sign up, and there are always some.
 */
export const createLoanValidator = vine.create({
  collectionItemId: vine.number().exists({ table: 'collection_items', column: 'id' }),
  /** One of the two, checked in the manager: see LoanManager.create. */
  borrowerId: vine.number().exists({ table: 'users', column: 'id' }).optional(),
  /** Somebody with no account here, written down as they are known. */
  borrowerName: vine.string().trim().minLength(2).maxLength(120).optional(),
  quantity: vine.number().positive().withoutDecimals().max(9999),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})
