import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'
import { FORMATS } from '#constants/tournaments'

export const listTournamentsValidator = vine.create({
  ...paginationFields,
  format: vine.enum(FORMATS).optional(),
  country: vine.string().trim().optional(),
  type: vine.string().trim().optional(),
  set: vine.string().trim().optional(),
})
