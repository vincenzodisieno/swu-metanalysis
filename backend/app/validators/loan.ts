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
  /** Whoever LoanManager.counterparts tells apart by an id. */
  personId: vine.number().positive().withoutDecimals().optional(),
  /** Anybody else, as the lender wrote them down: an address or a name. */
  personName: vine.string().trim().maxLength(254).optional(),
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
 * A borrower is an address, a name, or the same person as in an earlier loan.
 *
 * With the address, whoever has an account under it finds the loan on their own page. The
 * site never says whether somebody does, and never offers a list of people to pick from:
 * two people who lend each other cards already know each other.
 *
 * The name is for the people who will not sign up, and there are always some.
 */
export const createLoanValidator = vine.create({
  collectionItemId: vine.number().exists({ table: 'collection_items', column: 'id' }),
  /** One of the three, checked in the manager: see LoanManager.create. */
  borrowerEmail: vine.string().trim().email().maxLength(254).optional(),
  borrowerName: vine.string().trim().minLength(2).maxLength(120).optional(),
  /** A loan of the lender's own, whose borrower is this one too. */
  sameAsLoan: vine.number().positive().withoutDecimals().optional(),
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
