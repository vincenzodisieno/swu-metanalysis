import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A tournament happens on a day, not at an instant.
 *
 * `date` was a timestamptz written by Luxon in the worker's own zone, so the
 * same event landed on a different UTC instant depending on where the process
 * ran: under TZ=Europe/Rome the 16th was stored as the 15th at 22:00Z. A filter
 * for the 16th binds midnight UTC, so the range dropped its first day and
 * quietly swallowed the day after its last - a bug that could not reproduce in
 * a UTC development environment.
 *
 * The cast reads every stored instant back in Europe/Rome, which recovers the
 * intended day for both populations: a row written at 00:00Z is 02:00 there and
 * a row written at 22:00Z is 00:00 there, and both land on the right date.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.raw(
      `alter table tournaments
         alter column date type date using (date at time zone 'Europe/Rome')::date`
    )

    this.schema.alterTable('tournaments', (table) => {
      table.index(['date'])
    })

    // Every per-player aggregate keys on this. The unique index on
    // (tournament_id, player_id) leads with the wrong column to serve them.
    this.schema.alterTable('entries', (table) => {
      table.index(['player_id'])
    })
  }

  async down() {
    this.schema.alterTable('entries', (table) => {
      table.dropIndex(['player_id'])
    })

    this.schema.alterTable('tournaments', (table) => {
      table.dropIndex(['date'])
    })

    this.schema.raw(
      `alter table tournaments
         alter column date type timestamptz using date::timestamptz`
    )
  }
}
