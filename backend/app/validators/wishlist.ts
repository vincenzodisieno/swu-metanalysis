import vine from '@vinejs/vine'
import { CARD_SEARCH_MAX } from '#constants/catalog'
import { WISH_COUNTINGS, WISH_GOAL_MAX_COPIES } from '#constants/wishlist'

/** Enough for every card of every expansion in one export. */
const GOAL_PAGE_MAX = 5000

const quantity = () => vine.number().min(0).withoutDecimals().max(99)
const note = () => vine.string().trim().maxLength(500).nullable().optional()
const source = () => vine.string().trim().maxLength(200).nullable().optional()

/**
 * How many copies of this card the reader wants to own in all; zero takes the
 * wish off. With `cardVariantId` it is that printing and no other; without, the
 * card in any version.
 */
export const setWishValidator = vine.create({
  cardId: vine.number().exists({ table: 'cards', column: 'id' }),
  cardVariantId: vine
    .number()
    .exists({ table: 'card_variants', column: 'id' })
    .nullable()
    .optional(),
  quantity: quantity(),
  note: note(),
  source: source(),
})

/** Several at once, by name: what a list is missing, from the coverage panel. */
export const addWishesValidator = vine.create({
  cards: vine
    .array(
      vine.object({
        name: vine.string().trim().minLength(1).maxLength(200),
        quantity: vine.number().positive().withoutDecimals().max(99),
      })
    )
    .minLength(1)
    .maxLength(120),
  source: source(),
})

/** A goal: a set (none is every expansion), how many copies, and what counts. */
export const wishGoalValidator = vine.create({
  set: vine.string().trim().minLength(1).maxLength(16).nullable().optional(),
  copies: vine.number().withoutDecimals().min(1).max(WISH_GOAL_MAX_COPIES),
  counting: vine.enum(WISH_COUNTINGS),
})

/** A page of what a goal is missing; the export asks for all of it at once. */
export const goalMissingValidator = vine.create({
  page: vine.number().withoutDecimals().min(1).optional(),
  perPage: vine.number().withoutDecimals().min(1).max(GOAL_PAGE_MAX).optional(),
  search: vine.string().trim().maxLength(CARD_SEARCH_MAX).optional(),
})

/** Turns the wishlist's link on or off. */
export const shareWishlistValidator = vine.create({ shared: vine.boolean() })

export const updateWishValidator = vine.create({ quantity: quantity(), note: note() })
