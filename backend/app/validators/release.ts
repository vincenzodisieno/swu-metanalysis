import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listReleasesValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})
