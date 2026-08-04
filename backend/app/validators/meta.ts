import vine from '@vinejs/vine'

export const deckCardsValidator = vine.create({
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})

export const matchupsValidator = vine.create({
  /**
   * Optional cut of the matrix, most played archetypes first. Omitted, the
   * matrix covers every leader and base pair on record.
   */
  limit: vine.number().positive().withoutDecimals().min(4).optional(),
})
