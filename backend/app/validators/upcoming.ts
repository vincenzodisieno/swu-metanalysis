import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

export const upcomingCalendarValidator = vine.create({
  ...listQueryFields,
  /** Half a year: the championships are announced a season ahead of the shops. */
  weeks: vine.number().min(1).max(30).optional(),
})
