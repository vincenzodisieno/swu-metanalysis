import vine from '@vinejs/vine'
import { AUDIENCES, DEVICES, USAGE_EVENTS } from '#constants/usage'

/** One flush of a page's queue; a visit that did more sends it in several. */
const EVENTS_PER_REQUEST = 40

export const usageEventsValidator = vine.create({
  device: vine.enum(DEVICES),
  locale: vine.string().maxLength(8),
  referrer: vine.string().maxLength(160).optional(),
  events: vine
    .array(
      vine.object({
        name: vine.enum(USAGE_EVENTS),
        route: vine.string().maxLength(160).optional(),
        path: vine.string().maxLength(300).optional(),
        detail: vine.string().maxLength(160).optional(),
      })
    )
    .minLength(1)
    .maxLength(EVENTS_PER_REQUEST),
})

export const usageReportValidator = vine.create({
  days: vine.number().withoutDecimals().min(1).max(200).optional(),
  audience: vine.enum(AUDIENCES).optional(),
})

export const errorReportValidator = vine.create({
  source: vine.enum(['browser', 'render'] as const),
  message: vine.string().maxLength(2_000),
  stack: vine.string().maxLength(20_000).optional(),
  route: vine.string().maxLength(160).optional(),
  path: vine.string().maxLength(300).optional(),
})

export const errorListValidator = vine.create({
  resolved: vine.boolean().optional(),
})
