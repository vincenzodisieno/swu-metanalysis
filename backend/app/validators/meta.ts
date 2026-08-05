import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

export const deckCardsValidator = vine.create({
  ...listQueryFields,
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})

export const deckScoresValidator = vine.create({
  ...listQueryFields,
})

export const matchupsValidator = vine.create({
  ...listQueryFields,
  /**
   * Optional cut of the matrix, most played archetypes first. Omitted, the
   * matrix covers every leader and base pair on record.
   */
  limit: vine.number().positive().withoutDecimals().min(4).optional(),
})
