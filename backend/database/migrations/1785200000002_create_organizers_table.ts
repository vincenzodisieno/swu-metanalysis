import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'organizers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      // melee's own id for the organization, which is what a tournament page
      // links to and the only stable handle: shops rename themselves.
      table.integer('melee_id').notNullable().unique()
      table.string('name').notNullable()

      // Published by the organizer on their own melee page, for people to
      // contact them about their events. Read-only here.
      table.string('email').nullable()
      /*
       * Whatever the organizer put in their socials block, stored as they wrote
       * it and named nothing.
       *
       * A column per network needs a rule for sorting links into it, and every
       * version of that rule was wrong: the first attempt filed Google's font
       * CDN as a shop's website, the second filed Star City Games' Twitch
       * channel the same way. There is always one more network. The page shows
       * these as links and so does the app, so a host is all the label anyone
       * needs - and an unrecognised one costs nothing.
       *
       * No phone number: melee publishes one for a venue, never for the
       * organization.
       */
      table.jsonb('links').notNullable().defaultTo('[]')

      // When the contact block was last read, so a backfill can skip what it
      // already knows and a refresh can find the stalest first.
      table.timestamp('contacted_at').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.alterTable('tournaments', (table) => {
      table.integer('organizer_id').unsigned().nullable().references('id').inTable('organizers')
      table.index('organizer_id')
    })
  }

  async down() {
    this.schema.alterTable('tournaments', (table) => {
      table.dropColumn('organizer_id')
    })
    this.schema.dropTable(this.tableName)
  }
}
