import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { FORMATS } from '#constants/tournaments'

export const listTournamentsValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  format: vine.enum(FORMATS).optional(),
  country: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
  set: vine.string().trim().optional(),
})
