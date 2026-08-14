import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_name_aliases'

  /**
   * A scraped name, answered by hand.
   *
   * Some names never reach the catalog on their own: a decklist writes a
   * subtitle the publisher spells differently, an organiser types a card in by
   * hand. Correcting the entry itself would not survive - a reimport deletes a
   * tournament's entries and builds them again from the scrape - so the
   * correction is kept here, where resolution reads it, and applies to every
   * row that carries the name and to every import that meets it again.
   *
   * Keyed on the normalised form, not the raw text: the same name reaches us
   * with a trailing space or a different case, and each spelling would
   * otherwise need its own correction. The raw name is kept alongside only to
   * show whoever made it what they were looking at.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('key').notNullable().unique()
      table.string('name').notNullable()
      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      // Who answered it, kept for the audit page rather than for any rule. Null
      // once that user is deleted, which does not make the alias any less true.
      table.integer('user_id').unsigned().nullable().references('users.id').onDelete('SET NULL')

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
