import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'job_runs'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('job_id').notNullable().unique()
      table.string('job_name').notNullable()
      table.string('queue').notNullable()

      table
        .integer('user_id')
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
        .nullable()

      table
        .enum('status', ['queued', 'running', 'completed', 'failed'])
        .notNullable()
        .defaultTo('queued')
      table.integer('attempt').unsigned().notNullable().defaultTo(1)

      table.jsonb('payload').nullable()
      table.jsonb('result').nullable()
      table.text('error').nullable()

      table.timestamp('started_at').notNullable()
      table.timestamp('finished_at').nullable()
      table.integer('duration_ms').unsigned().nullable()

      table.timestamp('dismissed_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['job_name'])
      table.index(['status'])
      table.index(['user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
