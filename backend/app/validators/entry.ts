import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listEntriesValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})
