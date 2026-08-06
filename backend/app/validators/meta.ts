import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'
import { TREND_BUCKETS } from '#managers/meta_manager'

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

export const cardMetaValidator = vine.create({
  ...listQueryFields,
  cardId: vine.number().positive().withoutDecimals(),
})

export const deckTrendValidator = vine.create({
  ...listQueryFields,
  bucket: vine.enum(TREND_BUCKETS).optional(),
  /**
   * How many archetypes to chart, meta rank first. Capped low on purpose: the
   * page draws one plot per deck, and past a couple of dozen the grid stops
   * being readable long before the query stops being cheap.
   */
  limit: vine.number().positive().withoutDecimals().min(1).max(24).optional(),
})
