import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

export const listPlayersValidator = vine.create({
  ...paginationFields,
  search: vine.string().trim().optional(),
  minMatches: vine.number().positive().withoutDecimals().optional(),
  minTournaments: vine.number().positive().withoutDecimals().optional(),
})
