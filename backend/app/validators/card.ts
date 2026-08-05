import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

export const listCardsValidator = vine.create({
  ...paginationFields,
  set: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
})
