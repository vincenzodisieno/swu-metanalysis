import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listLoansValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

/**
 * The borrower is named by their address, not picked from a list.
 *
 * Registration is open, so an endpoint that lists everyone who has an account
 * would hand the whole membership to anybody who signs up. An address is
 * something you already know about a person you are handing cards to, and it
 * cannot be used to enumerate the ones you do not.
 */
export const createLoanValidator = vine.create({
  collectionItemId: vine.number().exists({ table: 'collection_items', column: 'id' }),
  borrowerEmail: vine.string().trim().email().maxLength(254),
  quantity: vine.number().positive().withoutDecimals().max(9999),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})
