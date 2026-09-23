import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listCardsValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  set: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
})

/**
 * `printing` is the version the reader opened - the plain card, its prestige
 * run, one prize tier - and what decides which finishes are quoted back. Absent
 * where the caller has no version in hand, which answers with every printing
 * the card has.
 */
export const cardPricesValidator = vine.create({
  printing: vine.string().trim().optional(),
})

/** The scraped name exactly as the unresolved page shows it, and its answer. */
export const aliasCardValidator = vine.create({
  name: vine.string().trim().minLength(1),
  cardId: vine.number().positive(),
})

/**
 * `cardId` may be null: taking an answer back is how a slot goes from settled
 * by hand to whatever the rules of the day make of it.
 */
export const assignSlotValidator = vine.create({
  entryId: vine.number().positive(),
  name: vine.string().trim().minLength(1),
  cardId: vine.number().positive().nullable(),
})

/** `types` is comma-separated, the shape a query string carries a list in. */
export const searchCardsValidator = vine.create({
  q: vine.string().trim().optional(),
  types: vine.string().trim().optional(),
})
