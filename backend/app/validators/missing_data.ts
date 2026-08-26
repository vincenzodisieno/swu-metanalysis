import vine from '@vinejs/vine'

export const repairDayValidator = vine.create({
  /** A calendar day, the unit the melee import takes. */
  date: vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
})
