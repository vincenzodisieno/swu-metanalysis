import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A wish can name one printing as well as a card.
 *
 * "Three Vanquish, any finish" and "the hyperspace foil Vanquish" are different
 * wishes, and a reader can hold both: the second is not met by the first's
 * plain copies. A wish with no printing is the card in any version, as before.
 *
 * The uniqueness moves to an index over `coalesce(card_variant_id, 0)`, because
 * a plain constraint treats two NULLs as different and would allow the same
 * any-version wish twice.
 */
export default class extends BaseSchema {
  protected tableName = 'wishlist_items'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['user_id', 'card_key'])
      table
        .integer('card_variant_id')
        .unsigned()
        .nullable()
        .references('card_variants.id')
        .onDelete('CASCADE')
    })

    this.defer(async (db) => {
      await db.rawQuery(
        `create unique index wishlist_items_user_card_printing_unique
         on wishlist_items (user_id, card_key, coalesce(card_variant_id, 0))`
      )
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery(`drop index if exists wishlist_items_user_card_printing_unique`)
      await db.rawQuery(`delete from wishlist_items where card_variant_id is not null`)
    })

    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('card_variant_id')
      table.unique(['user_id', 'card_key'])
    })
  }
}
