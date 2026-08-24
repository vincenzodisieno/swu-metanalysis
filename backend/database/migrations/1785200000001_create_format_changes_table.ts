import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'format_changes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      // Which format the change applies to. A suspension is usually Premier
      // only - Eternal keeps the card - so a change that did not name its format
      // would split the wrong metagame in two.
      table.string('format').notNullable()

      // The day the change takes effect, which is not the day it was announced:
      // an announcement names a date a week or two out, and a tournament played
      // in between was played under the old pool.
      table.date('effective_on').notNullable()

      table.string('kind').notNullable()

      // The card as the announcement names it, kept even when it resolves: this
      // is a record of what was said, and a catalog that later renames a
      // printing must not silently rewrite history.
      table.string('card_name').notNullable()
      table.integer('card_id').unsigned().nullable().references('id').inTable('cards')

      table.string('source_url').nullable()
      table.text('note').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      // One row per card per format per day. The same announcement banning three
      // cards is three rows; the same card banned twice on one day is a mistake.
      table.unique(['format', 'effective_on', 'card_name'])
      table.index(['format', 'effective_on'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
