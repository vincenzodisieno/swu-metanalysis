import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'decks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('url').notNullable().unique()
      table.string('leader').notNullable()
      table.string('base').notNullable()
      table.jsonb('main_deck').notNullable().defaultTo('[]')
      table.jsonb('sideboard').notNullable().defaultTo('[]')

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
