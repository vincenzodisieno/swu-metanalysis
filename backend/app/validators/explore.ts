import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'
import {
  EXPLORE_COLUMNS,
  EXPLORE_DIMENSIONS,
  EXPLORE_METRICS,
  EXPLORE_ROW_LIMIT,
} from '#constants/explore'
import { SORT_DIRECTIONS } from '#constants/list_query'

export const exploreValidator = vine.create({
  ...listQueryFields,
  rows: vine.enum(EXPLORE_DIMENSIONS),
  columns: vine.enum(EXPLORE_COLUMNS).optional(),
  sort: vine.enum(EXPLORE_METRICS).optional(),
  direction: vine.enum(SORT_DIRECTIONS).optional(),
  minMatches: vine.number().withoutDecimals().min(0).max(100_000).optional(),
  limit: vine.number().withoutDecimals().min(1).max(EXPLORE_ROW_LIMIT).optional(),
})
