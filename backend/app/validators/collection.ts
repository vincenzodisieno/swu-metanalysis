import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { CARD_FINISHES } from '#constants/collection'
import { CARD_LOCALES } from '#constants/cards'

export const listCollectionValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

const quantity = () => vine.number().positive().withoutDecimals().max(9999)

export const addCollectionItemValidator = vine.create({
  cardId: vine.number().exists({ table: 'cards', column: 'id' }),
  locale: vine.enum(CARD_LOCALES),
  finish: vine.enum(CARD_FINISHES),
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})

/** The printing itself never moves: a copy that turned out to be foil is a
 *  different object, so it is removed and the right one added. */
export const updateCollectionItemValidator = vine.create({
  quantity: quantity(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})
