import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What readers open and use, counted without knowing who they are.
 *
 * `visitor` is a hash that changes every day: enough to tell ten readers from one
 * reader ten times over, not enough to follow anybody to the next day. No address, no
 * account and no user agent is stored.
 */
export default class extends BaseSchema {
  protected tableName = 'usage_events'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id')
      table.string('name', 24).notNullable()
      table.string('visitor', 32).notNullable()
      table.string('audience', 12).notNullable()
      table.string('device', 12).notNullable()
      table.string('locale', 8).notNullable()
      table.string('route', 160).nullable()
      table.string('path', 300).nullable()
      table.string('detail', 160).nullable()
      table.string('referrer', 160).nullable()
      table.integer('value').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()

      table.index(['created_at', 'name'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
