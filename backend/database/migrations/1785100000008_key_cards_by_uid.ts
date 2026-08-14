import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * The card's identity is the publisher's uid, not its set and number.
   *
   * Set and number identify a *printing*, and those now live in
   * `card_variants`. They were never quite unique for a card either: a set
   * numbers its tokens and its double-sided cards in ways that collide, which
   * is what this constraint started failing on the moment the catalog came
   * from the publisher rather than from swu-db.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['set', 'number'])
      table.unique(['card_uid'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['card_uid'])
      table.unique(['set', 'number'])
    })
  }
}
