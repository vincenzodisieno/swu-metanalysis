import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'collection_items'

  /**
   * A collection counts printings, not cards.
   *
   * `finish` was four words - standard, foil, hyperspace, hyperfoil - guessing
   * at something the catalog already records exactly: `card_variants` has a row
   * per printing with its own set, collector number, art and `variant_type`,
   * and those types are `Standard Foil`, `Hyperspace Foil`, `Showcase`,
   * `Serialized Prestige`, `Weekly Play`. The last one is the tournament promo,
   * which the four-word enum could not express at all - and telling a promo
   * apart from the expansion printing is most of the point of listing what you
   * own.
   *
   * The old rows are carried over rather than dropped: the printing whose type
   * matches the finish they claimed, and the plain one when nothing matches.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('card_variant_id').unsigned().nullable().references('card_variants.id')
      table.dropUnique(['user_id', 'card_id', 'locale', 'finish'])
    })

    this.defer(async (db) => {
      await db.rawQuery(
        `update collection_items ci
         set card_variant_id = (
           select v.id from card_variants v
           where v.card_id = ci.card_id
           order by
             case lower(v.variant_type)
               when lower(replace(ci.finish, 'hyperfoil', 'hyperspace foil')) then 0
               else 1
             end,
             case when v.variant_type = 'Standard' then 0 else 1 end,
             v.id
           limit 1
         )`
      )
      // A card with no printing at all cannot be owned as one.
      await db.rawQuery(`delete from collection_items where card_variant_id is null`)
    })

    this.schema.alterTable(this.tableName, (table) => {
      table.integer('card_variant_id').unsigned().notNullable().alter()
      table.dropColumn('card_id')
      table.dropColumn('finish')
      table.unique(['user_id', 'card_variant_id', 'locale'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['user_id', 'card_variant_id', 'locale'])
      table.integer('card_id').unsigned().nullable().references('cards.id')
      table.string('finish').nullable()
      table.dropColumn('card_variant_id')
    })
  }
}
