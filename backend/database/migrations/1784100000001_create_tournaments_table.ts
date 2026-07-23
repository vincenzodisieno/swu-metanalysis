import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'tournaments'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('type').notNullable()
      table.integer('players').notNullable()
      table.string('set').notNullable()
      table.timestamp('date').notNullable()
      table.string('location').notNullable()
      table.string('structure').notNullable()
      table.string('melee_link').notNullable()
      table.string('country').notNullable()
      table.string('format').notNullable().defaultTo('Premier')
      table.jsonb('leaderboard').notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index(['format'])
      table.index(['country'])
      table.index(['type'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
