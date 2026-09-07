import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

export const upcomingCalendarValidator = vine.create({
  ...listQueryFields,
  /** How many weeks ahead; the manager caps what it will look at either way. */
  weeks: vine.number().min(1).max(12).optional(),
})
