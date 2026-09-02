import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_translations'

  /**
   * One row per card per language, holding only what a reader sees.
   *
   * A table beside `cards` rather than columns on it, because the publisher
   * translates at its own pace: 9185 cards exist in English and 9172 in French,
   * so a language is a set of rows that may be missing, not a column that would
   * have to be null on thousands of them.
   *
   * English is deliberately absent. It is what `cards` already holds, it is the
   * language every decklist and every standing arrives in, and duplicating it
   * here would create a second place for the name a lookup resolves against.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      table.string('locale').notNullable()

      table.string('subtitle').nullable()
      table.string('type').nullable()
      table.jsonb('traits').nullable()
      table.jsonb('arenas').nullable()
      table.string('rarity').nullable()
      table.string('set_name').nullable()
      // The art is printed in the language too - the file is SWH01it_005 rather
      // than SWH01_005 - so a translated card is also a different picture.
      table.string('front_art', 1000).nullable()
      table.string('back_art', 1000).nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      // One translation per card per language, and the index the lookups use:
      // every read is "this locale, these cards".
      table.unique(['card_id', 'locale'])
      table.index(['locale'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
