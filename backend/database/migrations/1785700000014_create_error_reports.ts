import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Every distinct failure once, with how often it happened: the hundredth reader who meets
 * a bug is a number on its row, not a hundredth row to read.
 */
export default class extends BaseSchema {
  protected tableName = 'error_reports'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('fingerprint', 64).notNullable().unique()
      table.string('source', 12).notNullable()
      table.text('message').notNullable()
      table.text('stack').nullable()
      table.string('route', 160).nullable()
      table.string('path', 300).nullable()
      table.string('agent', 300).nullable()
      table.integer('occurrences').notNullable().defaultTo(1)
      table.timestamp('first_seen_at', { useTz: true }).notNullable()
      table.timestamp('last_seen_at', { useTz: true }).notNullable()
      table.timestamp('resolved_at', { useTz: true }).nullable()
      table.timestamp('announced_at', { useTz: true }).nullable()

      table.index(['resolved_at', 'last_seen_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
