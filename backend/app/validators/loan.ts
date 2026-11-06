import vine from '@vinejs/vine'
import { LOAN_DIRECTIONS, LOAN_STATUSES } from '#constants/loans'

/**
 * Which loans to list: one direction or both, open or all of them, and with
 * one person - the history with somebody is the question a lender asks before
 * handing them another card.
 */
export const listLoansValidator = vine.create({
  direction: vine.enum(LOAN_DIRECTIONS).optional(),
  status: vine.enum(LOAN_STATUSES).optional(),
  /** A member, by id; see LoanManager.counterparts. */
  personId: vine.number().positive().withoutDecimals().optional(),
  /** Somebody with no account, as the lender wrote them down. */
  personName: vine.string().trim().maxLength(120).optional(),
})

/**
 * A calendar day, for the reason given on effectiveOn in the format change
 * validator: a loan is due back on a day, not at an hour.
 */
const day = () =>
  vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)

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
  /** When the copies are expected back; none means the loan is never late. */
  dueOn: day().nullable().optional(),
})

/** Some of the copies, or all of them when no number is given. */
export const returnLoanValidator = vine.create({
  quantity: vine.number().positive().withoutDecimals().max(9999).optional(),
})

/** A loan's date moved, or taken away. */
export const updateLoanValidator = vine.create({
  dueOn: day().nullable(),
})
