import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { FORMAT_CHANGE_KINDS } from '#constants/format_changes'
import { FORMATS } from '#constants/tournaments'

export const listFormatChangesValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  search: vine.string().trim().optional(),
})

/**
 * The day the change takes effect, not the day it was announced.
 *
 * A calendar day, spelled out, rather than `vine.date()` - which wants a
 * datetime and rejects a bare `2026-09-01`. Insisting on the day is the point: a
 * tournament is filed under a day too, and a boundary carrying a clock would put
 * the events of its own morning on one side of itself and the afternoon's on the
 * other, differently in each reader's timezone.
 */
const effectiveOn = () =>
  vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)

export const createFormatChangeValidator = vine.create({
  format: vine.enum(FORMATS),
  effectiveOn: effectiveOn(),
  kind: vine.enum(FORMAT_CHANGE_KINDS),
  cardName: vine.string().trim().minLength(1).maxLength(255),
  sourceUrl: vine.string().trim().url().maxLength(500).optional().nullable(),
  note: vine.string().trim().maxLength(1000).optional().nullable(),
})

export const updateFormatChangeValidator = vine.create({
  format: vine.enum(FORMATS).optional(),
  effectiveOn: effectiveOn().optional(),
  kind: vine.enum(FORMAT_CHANGE_KINDS).optional(),
  cardName: vine.string().trim().minLength(1).maxLength(255).optional(),
  sourceUrl: vine.string().trim().url().maxLength(500).optional().nullable(),
  note: vine.string().trim().maxLength(1000).optional().nullable(),
})

export const formatChangeImpactValidator = vine.create({
  format: vine.string().trim().minLength(1),
  /** The day the change took effect, which is also where the period opens. */
  effectiveOn: vine
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
})
