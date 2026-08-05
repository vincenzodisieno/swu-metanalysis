import vine from '@vinejs/vine'
import { MAX_PER_PAGE } from '#constants/pagination'
import { LIST_QUERY_PARAM } from '#constants/list_query'

export const idParamValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
})

export const paginationFields = {
  page: vine.number().positive().withoutDecimals().optional(),
  perPage: vine.number().positive().withoutDecimals().max(MAX_PER_PAGE).optional(),
}

/**
 * The filter bar's whole state, JSON-encoded (see #constants/list_query).
 *
 * Validated no further than "a string": what is inside is shaped by
 * decodeListQuery and then checked field by field against the manager's
 * modifier map, which is the only place that knows what this list can answer.
 */
export const listQueryFields = {
  [LIST_QUERY_PARAM]: vine.string().optional(),
}
