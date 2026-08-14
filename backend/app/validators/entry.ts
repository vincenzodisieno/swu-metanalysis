import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listEntriesValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

export const searchBaseArchetypesValidator = vine.create({
  q: vine.string().trim().optional(),
})
