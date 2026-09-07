import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  /**
   * The events that have been announced but have not happened.
   *
   * Its own table rather than rows in `tournaments` with a flag: everything that
   * reads `tournaments` assumes results - entries, rounds, matches, a set, a
   * score - and an announcement has none of those and never will until it is
   * played and imported for real. A flag would put a row with no entries in
   * front of every meta query and make the absence of standings ambiguous
   * between "not published" and "not played yet".
   *
   * Nothing here is derived from our own archive. It is a copy of somebody
   * else's list, refreshed whole, which is why `source_url` is on every row and
   * why the only identity is the pair a listing actually keys on.
   */
  async up() {
    this.schema.createTable('upcoming_tournaments', (table) => {
      table.increments('id')
      table.date('date').notNullable()
      table.string('name').notNullable()
      // The same three words the results side uses, so a calendar row and an
      // imported event can be compared without translating either.
      table.string('format').notNullable()
      table.string('city').notNullable().defaultTo('')
      table.string('country').notNullable().defaultTo('')
      /** Announced attendance where the listing carries one; usually absent. */
      table.integer('players').nullable()
      /**
       * The melee event, where one exists already. It is what lets a calendar
       * row be matched against a tournament we have imported - the names drift,
       * the link does not.
       */
      table.string('melee_link').nullable()
      /** Wherever the announcement itself lives: a store page, an organiser. */
      table.string('info_url').nullable()
      table.string('source_url').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      // A listing keys a row on the day and the event's name; a second row for
      // the same pair is the same announcement scraped twice.
      table.unique(['date', 'name'])
      table.index(['date'])
    })
  }

  async down() {
    this.schema.dropTable('upcoming_tournaments')
  }
}
