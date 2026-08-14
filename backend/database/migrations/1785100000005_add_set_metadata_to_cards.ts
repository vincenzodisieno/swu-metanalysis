import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * Tells an expansion apart from the promo and convention sets that reprint
   * its cards.
   *
   * The catalog is about to hold both, because a judge foil or a store
   * showdown promo is a card people want to look up and price. Name resolution
   * must not: a decklist writes "Darth Vader, Dark Lord of the Sith" and the
   * archetype is derived from the base's rarity, so letting a promo printing
   * win that lookup could rewrite an archetype for the whole meta.
   *
   * `main_set` is the flag that keeps the two apart. It is set at import time
   * from a curated list rather than read off the feed: swu-db publishes no such
   * distinction, and guessing it from card counts would silently reclassify a
   * set the day someone prints an unusual one.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('main_set').notNullable().defaultTo(true)
      table.string('set_name').nullable()
      // Promo sets that swu-db files under an expansion, so the catalog can
      // group them where a reader expects to find them.
      table.string('parent_set').nullable()
      table.string('variant_type').nullable()

      table.index(['main_set'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('main_set')
      table.dropColumn('set_name')
      table.dropColumn('parent_set')
      table.dropColumn('variant_type')
    })
  }
}
