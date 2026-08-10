import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_prices'

  /**
   * A row per printing per marketplace per finish, rather than price columns on
   * `cards`.
   *
   * The same printing has a foil and a non-foil price that are not each other's
   * multiple, and the market a price is quoted on is part of what the number
   * means - a US dollar market price answers a different question from a
   * European one. Columns on `cards` would have forced a choice of both.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      table.string('source').notNullable()
      table.string('variant').notNullable()
      table.string('currency', 3).notNullable()
      // The marketplace's own id for the printing, so a re-import can be
      // reconciled against the source without matching on set and number again.
      table.string('external_id').nullable()

      // Float rather than numeric, deliberately: pg hands a numeric back as a
      // string to preserve precision, and these figures are a scraped quote to
      // two decimals that is only ever displayed or summed into a deck total.
      // Carrying them as strings would push a parse into every reader to buy
      // exactness that the source never had.
      table.double('low').nullable()
      table.double('mid').nullable()
      table.double('high').nullable()
      // What copies actually sold for, where the source reports it. Null on a
      // printing with no recent sales, which is not the same as free.
      table.double('market').nullable()

      table.timestamp('fetched_at').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['card_id', 'source', 'variant'])
      table.index(['card_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
