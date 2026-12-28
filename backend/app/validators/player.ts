import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

export const listPlayersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
})

/** The detail answers to the same scope as the list; see getWithTournaments. */
export const showPlayerValidator = vine.create({
  ...listQueryFields,
})

const year = () => vine.number().withoutDecimals().range([2024, 2100])

export const yearValidator = vine.create({ year: year() })

export const playerYearValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
  year: year(),
})
