import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

export const weeksValidator = vine.create({
  ...listQueryFields,
})

export const weeklyReportValidator = vine.create({
  ...listQueryFields,
  /** Any day inside the week; the manager moves it to the Monday itself. */
  week: vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
})
