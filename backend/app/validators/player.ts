import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listPlayersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})
