import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { CARD_LOCALES } from '#constants/cards'

export const listCollectionValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

const quantity = () => vine.number().positive().withoutDecimals().max(9999)

/** The printing, not the card: a promo and an expansion copy are not the same thing to own. */
export const addCollectionItemValidator = vine.create({
  cardVariantId: vine.number().exists({ table: 'card_variants', column: 'id' }),
  locale: vine.enum(CARD_LOCALES).nullable().optional(),
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})

/**
 * How many of one printing you have, set outright rather than added to.
 *
 * What the catalog asks is "have I got this, and how many", and the answer
 * moves by one in either direction. Zero is a legitimate answer and means the
 * row goes away.
 */
export const setPrintingValidator = vine.create({
  locale: vine.enum(CARD_LOCALES).nullable().optional(),
  quantity: vine.number().min(0).withoutDecimals().max(9999),
})

/**
 * A list to hold the collection against: names as a decklist spells them, and
 * how many of each it needs. Capped at a deck and a sideboard's worth with room
 * to spare, since a list is the only thing anyone sends here.
 */
export const coverageValidator = vine.create({
  cards: vine
    .array(
      vine.object({
        name: vine.string().trim().minLength(1).maxLength(200),
        quantity: vine.number().positive().withoutDecimals().max(99),
      })
    )
    .maxLength(120),
})

/** The printing itself never moves: a copy that turned out to be the foil is a
 *  different object, so it is removed and the right one added. */
export const updateCollectionItemValidator = vine.create({
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})
