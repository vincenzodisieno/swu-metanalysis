import vine from '@vinejs/vine'

export const deckCardsValidator = vine.create({
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})

export const matchupsValidator = vine.create({
  /** How many archetypes the matrix covers; beyond ~30 it is mostly noise. */
  limit: vine.number().positive().withoutDecimals().min(4).max(40).optional(),
})
