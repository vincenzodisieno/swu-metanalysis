import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

export const listCardsValidator = vine.create({
  ...paginationFields,
  search: vine.string().trim().optional(),
  set: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
})
