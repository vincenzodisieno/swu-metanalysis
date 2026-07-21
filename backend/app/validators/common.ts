import vine from '@vinejs/vine'
import { MAX_PER_PAGE } from '#constants/pagination'

export const idParamValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
})

/**
 * Spread into each resource's list validator alongside its own filter
 * fields, e.g. `vine.create({ ...paginationFields, search: vine.string().optional() })`.
 */
export const paginationFields = {
  page: vine.number().positive().withoutDecimals().optional(),
  perPage: vine.number().positive().withoutDecimals().max(MAX_PER_PAGE).optional(),
}
