import vine from '@vinejs/vine'

/**
 * The whole ladder at once: a rank for each type, or null to take it off.
 * Ranks may repeat - two tiers on one rank are one level.
 */
export const updateEventLevelsValidator = vine.create({
  levels: vine
    .array(
      vine.object({
        type: vine.string().trim().minLength(1).maxLength(120),
        rank: vine.number().min(0).max(1000).withoutDecimals().nullable(),
      })
    )
    .maxLength(200),
})
