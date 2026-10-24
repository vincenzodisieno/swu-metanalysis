import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * When a failed run was posted to the admin channel; see JobAlertService.
 *
 * A column rather than a flag in memory because more than one web container
 * sweeps the same table: the claim is what makes a failure arrive once, not
 * once per container.
 */
export default class extends BaseSchema {
  protected tableName = 'job_runs'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('alerted_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('alerted_at')
    })
  }
}
