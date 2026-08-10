import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_price_points'

  /**
   * One reading per card per day, kept.
   *
   * `card_prices` is overwritten on every import - it answers "what does this
   * cost", which is the only thing most of the app asks. It cannot answer "is
   * it going up", because yesterday's number is gone the moment today's
   * arrives, so the history is a second table rather than a longer one.
   *
   * A day, not an instant: the feed publishes once a day, and a row per import
   * would record the same number several times over whenever the job is re-run.
   * The unique key makes a re-run overwrite the day it belongs to.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      table.string('source').notNullable()
      table.string('variant').notNullable()
      table.date('day').notNullable()

      table.double('low').nullable()
      table.double('market').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['card_id', 'source', 'variant', 'day'])
      table.index(['card_id', 'day'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
