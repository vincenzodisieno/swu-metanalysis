import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Lists a reader imported and kept.
 *
 * `source` is what they pasted, kept as it was: the list is replaced by pasting
 * again rather than edited here, and the original text is the only version that
 * cannot have been misread. `cards` is that text read into names and counts,
 * stored so the list does not have to be parsed again on every visit.
 *
 * Private unless shared: `share_token` exists only while a link is out, and
 * clearing it is how the link is withdrawn.
 */
export default class extends BaseSchema {
  protected tableName = 'saved_decks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.string('name', 120).notNullable()
      table.text('source').notNullable()
      table.string('leader_name').nullable()
      table.string('base_name').nullable()
      table
        .integer('leader_card_id')
        .unsigned()
        .nullable()
        .references('cards.id')
        .onDelete('SET NULL')
      table
        .integer('base_card_id')
        .unsigned()
        .nullable()
        .references('cards.id')
        .onDelete('SET NULL')
      table.jsonb('cards').notNullable()
      table.string('share_token', 64).nullable().unique()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
