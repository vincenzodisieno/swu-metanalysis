import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'job_runs'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      // Queue-assigned job id. One row per dispatched job, updated across
      // retries rather than duplicated.
      table.string('job_id').notNullable().unique()
      table.string('job_name').notNullable()
      table.string('queue').notNullable()

      table.enum('status', ['running', 'completed', 'failed']).notNullable().defaultTo('running')
      table.integer('attempt').unsigned().notNullable().defaultTo(1)

      table.jsonb('payload').nullable()
      table.text('error').nullable()

      table.timestamp('started_at').notNullable()
      table.timestamp('finished_at').nullable()
      table.integer('duration_ms').unsigned().nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['job_name'])
      table.index(['status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
