import vine from '@vinejs/vine'
import { MAX_PER_PAGE } from '#constants/pagination'

export const idParamValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
})

export const paginationFields = {
  page: vine.number().positive().withoutDecimals().optional(),
  perPage: vine.number().positive().withoutDecimals().max(MAX_PER_PAGE).optional(),
}
