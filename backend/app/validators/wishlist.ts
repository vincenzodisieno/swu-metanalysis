import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'
import { CARD_SEARCH_MAX, COLLECTION_VIEWS } from '#constants/catalog'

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

/**
 * Every card a catalog view shows, by the same parameters the catalog sends:
 * "a playset of every card in the base set" is a set and a mode.
 */
export const addCatalogWishesValidator = vine.create({
  ...listQueryFields,
  set: vine.string().trim().optional(),
  search: vine.string().trim().maxLength(CARD_SEARCH_MAX).optional(),
  collection: vine.enum(COLLECTION_VIEWS).optional(),
  /**
   * `playset`: three of each card in any version, one for a leader or a base.
   * `one`: one of each card in any version. `version`: one of each version the
   * view shows, as that printing - a prestige tile is a wish for the prestige.
   * `printing`: one of every finish of every tile, foils and hyperspace too.
   */
  mode: vine.enum(['playset', 'one', 'version', 'printing'] as const),
  source: source(),
})

/** Turns the wishlist's link on or off. */
export const shareWishlistValidator = vine.create({ shared: vine.boolean() })

export const updateWishValidator = vine.create({ quantity: quantity(), note: note() })
