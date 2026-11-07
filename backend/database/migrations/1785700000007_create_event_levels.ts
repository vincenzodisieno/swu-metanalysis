import { BaseSchema } from '@adonisjs/lucid/schema'
import { DEFAULT_EVENT_LEVELS } from '#constants/event_levels'

/**
 * The order of organised-play tiers; see DEFAULT_EVENT_LEVELS for why it is
 * declared, and why it is a table rather than the constant itself.
 */
export default class extends BaseSchema {
  protected tableName = 'event_levels'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('type').notNullable().unique()
      table.integer('rank').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.defer(async (db) => {
      const now = new Date()
      await db.table(this.tableName).multiInsert(
        Object.entries(DEFAULT_EVENT_LEVELS).map(([type, rank]) => ({
          type,
          rank,
          created_at: now,
          updated_at: now,
        }))
      )
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
