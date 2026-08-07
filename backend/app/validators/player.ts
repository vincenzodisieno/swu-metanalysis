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
