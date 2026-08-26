import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listOrganizersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  search: vine.string().trim().optional(),
})
