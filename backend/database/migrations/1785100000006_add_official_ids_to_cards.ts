import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * The identifiers the official card database gives every printing.
   *
   * The catalog used to come from swu-db, which files each printing under a
   * set code of its own and states no relation between them - so a promo was
   * tied back to the card it reprints by matching its name, and that broke on
   * every typo the source carried. The publisher's own database numbers each
   * printing with a stable uid and names the printing it is a variant of, so
   * the relation is read rather than guessed.
   *
   * `set_sort` is the order the publisher lists its expansions in, which
   * replaces the release order this repo used to keep by hand.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('card_uid').nullable()
      // The base printing this one is a variant of: the hyperspace, showcase
      // and prestige treatments of a card all point at the plain printing.
      table.string('variant_of_uid').nullable()
      table.integer('set_sort').nullable()

      table.index(['card_uid'])
      table.index(['variant_of_uid'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('card_uid')
      table.dropColumn('variant_of_uid')
      table.dropColumn('set_sort')
    })
  }
}
