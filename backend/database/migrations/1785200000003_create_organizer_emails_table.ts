import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'organizer_emails'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('organizer_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('organizers')
        .onDelete('CASCADE')

      // Where it actually went, kept beside the organizer: an address that is
      // later corrected must not rewrite who was written to at the time.
      table.string('to_address').notNullable()

      // The second language it carried, or 'en' where the country had none.
      table.string('locale').notNullable()

      /*
       * What was sent, in full, rather than the template it came from.
       *
       * Templates change. A log that stored a reference would answer "we wrote
       * to them" without being able to say what they read, which is the only
       * part that matters when someone replies confused.
       */
      table.string('subject').notNullable()
      table.text('body').notNullable()

      // Which events prompted it, so a second message can leave them out.
      table.jsonb('tournament_ids').notNullable().defaultTo('[]')

      table.integer('sent_by_user_id').unsigned().nullable().references('id').inTable('users')
      table.timestamp('sent_at').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['organizer_id', 'sent_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
