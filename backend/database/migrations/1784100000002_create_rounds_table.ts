import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'rounds'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('tournament_id')
        .unsigned()
        .references('id')
        .inTable('tournaments')
        .onDelete('CASCADE')
        .notNullable()

      table.string('name').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['tournament_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
