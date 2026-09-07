import { UpcomingTournamentSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

export default class UpcomingTournament extends UpcomingTournamentSchema {
  /**
   * Accepts the `YYYY-MM-DD` the scraper reads off the listing as well as a
   * DateTime, for the same reason FormatChange.effectiveOn does: an announced
   * event is a calendar day, the column is a `date`, and the string is already
   * what the database wants.
   */
  @column.date({
    prepare: (value: DateTime | string) => (typeof value === 'string' ? value : value.toISODate()),
  })
  declare date: DateTime
}

export const UPCOMING_TOURNAMENT_READ_FIELDS = [
  'id',
  'date',
  'name',
  'format',
  'city',
  'country',
  'players',
  'meleeLink',
  'infoUrl',
  'sourceUrl',
] as const
