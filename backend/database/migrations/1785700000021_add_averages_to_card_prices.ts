import { BaseSchema } from '@adonisjs/lucid/schema'

/** What Cardmarket's price guide says of a printing beyond its cheapest copy; null on TCGplayer. */
export default class extends BaseSchema {
  protected tableName = 'card_prices'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.double('trend').nullable()
      table.double('avg1').nullable()
      table.double('avg7').nullable()
      table.double('avg30').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumns('trend', 'avg1', 'avg7', 'avg30')
    })
  }
}
