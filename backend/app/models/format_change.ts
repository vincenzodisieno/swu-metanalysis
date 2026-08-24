import { FormatChangeSchema } from '#database/schema'
import type { FormatChangeKind } from '#constants/format_changes'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'
import Card from '#models/card'

export default class FormatChange extends FormatChangeSchema {
  @column()
  declare kind: FormatChangeKind

  /**
   * Accepts the `YYYY-MM-DD` the validator hands over as well as a DateTime.
   *
   * The value arrives as a string because a period boundary is a calendar day
   * and validating it as one is the point; the column is a `date`, so the string
   * is already exactly what the database wants. Converting it in the manager
   * instead put a DateTime in front of the validator BaseManager runs of its
   * own accord, which then refused its own payload for not being a string.
   */
  @column.date({
    prepare: (value: DateTime | string) => (typeof value === 'string' ? value : value.toISODate()),
  })
  declare effectiveOn: DateTime

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}

/** What a client may write. `cardId` is resolved from the name, not sent. */
export const FORMAT_CHANGE_CREATE_FIELDS = [
  'format',
  'effectiveOn',
  'kind',
  'cardName',
  'sourceUrl',
  'note',
] as const

export const FORMAT_CHANGE_READ_FIELDS = [
  'id',
  'format',
  'effectiveOn',
  'kind',
  'cardName',
  'cardId',
  'sourceUrl',
  'note',
] as const
