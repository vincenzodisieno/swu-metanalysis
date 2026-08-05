import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'deck_cards'

  /**
   * Replaces the main_deck / sideboard JSON columns. The slots were only ever
   * read by unnesting them again (`jsonb_array_elements` in MetaManager, a name
   * match in DeckManager), and a row per slot makes "which decks play this
   * card" a join rather than a scan.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('deck_id').unsigned().notNullable().references('decks.id').onDelete('CASCADE')
      // Null when the decklist names a card the catalog has no printing of: a
      // new set the import has not run for, or a misspelling on melee's side.
      // The raw name is kept either way so the slot is never lost.
      table.integer('card_id').unsigned().nullable().references('cards.id').onDelete('SET NULL')
      table.string('name').notNullable()
      table.integer('quantity').notNullable()
      table.string('zone').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['deck_id', 'zone', 'name'])
      table.index(['card_id'])
    })

    this.schema.alterTable('decks', (table) => {
      table.dropColumn('main_deck')
      table.dropColumn('sideboard')
    })
  }

  async down() {
    this.schema.alterTable('decks', (table) => {
      table.jsonb('main_deck').notNullable().defaultTo('[]')
      table.jsonb('sideboard').notNullable().defaultTo('[]')
    })

    this.schema.dropTable(this.tableName)
  }
}
