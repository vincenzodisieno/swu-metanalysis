import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'collection_items'

  /**
   * What one person owns, counted by printing.
   *
   * The unit is not "a card" but "a card in a language and a finish": an
   * Italian hyperspace Cad Bane and an English standard one are two different
   * objects to own, to lend and to price, and folding them into one row would
   * lose the only facts a collector cares about.
   *
   * Quantity rather than a row per copy. Four of the same printing are
   * interchangeable - nobody tracks which one they lent - so a row per copy
   * would be four rows nothing can tell apart.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      table.string('locale').notNullable()
      table.string('finish').notNullable()
      table.integer('quantity').unsigned().notNullable().defaultTo(1)
      table.text('note').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Adding a printing you already have raises the count instead of writing a
      // second row, so the collection cannot hold the same thing twice.
      table.unique(['user_id', 'card_id', 'locale', 'finish'])
      table.index(['user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
