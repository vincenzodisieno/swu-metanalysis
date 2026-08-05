import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listCardsValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  set: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
})
