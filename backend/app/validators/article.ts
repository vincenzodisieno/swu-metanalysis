import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listArticlesValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})
