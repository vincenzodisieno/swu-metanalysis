import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_variants'

  /**
   * Every printing of a card, apart from the card itself.
   *
   * A card and a printing are two different things and were one row until now,
   * which is why the catalog kept having to explain itself: a hyperspace and a
   * showcase are the same card to a deck and different objects to a collector,
   * and the same table was answering both questions. Splitting them means the
   * one that matters for the game - `cards` - holds one row per card and
   * nothing else, so a decklist naming "Darth Vader, Dark Lord of the Sith"
   * can only ever resolve to the card, never to a store showdown promo of it.
   *
   * Everything a printing owns rather than shares lives here: its own set, its
   * own collector number, its own art, and what kind of printing it is. The
   * plain printing gets a row too, so a price or an image can be asked for by
   * printing without the caller special-casing the first one.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('card_id').unsigned().references('cards.id').onDelete('CASCADE').notNullable()

      // The publisher's own id for this printing; what the import keys on.
      table.string('card_uid').notNullable().unique()
      table.string('set').notNullable()
      table.string('set_name').nullable()
      table.integer('set_sort').nullable()
      table.string('number').notNullable()
      // `Standard`, `Hyperspace Foil`, `GC Prize Wall` - the publisher's own
      // vocabulary, so a section heading is read rather than parsed.
      table.string('variant_type').notNullable()
      table.string('front_art').notNullable()
      table.string('back_art').nullable()
      table.string('rarity').nullable()

      table.timestamp('created_at', { useTz: true })
      table.timestamp('updated_at', { useTz: true })

      table.index(['card_id'])
      table.index(['set'])
      table.index(['variant_type'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
