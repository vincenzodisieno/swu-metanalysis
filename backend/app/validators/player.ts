import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

export const listPlayersValidator = vine.create({
  ...paginationFields,
  search: vine.string().trim().optional(),
})
