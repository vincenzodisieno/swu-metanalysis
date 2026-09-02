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
  locale: vine.enum(CARD_LOCALES),
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})

/** The printing itself never moves: a copy that turned out to be the foil is a
 *  different object, so it is removed and the right one added. */
export const updateCollectionItemValidator = vine.create({
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})
