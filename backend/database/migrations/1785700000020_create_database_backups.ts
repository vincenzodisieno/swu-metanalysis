import { BaseSchema } from '@adonisjs/lucid/schema'

/** One row per copy of the database that went well, written by infra/app/backup/backup.sh. */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('database_backups', (table) => {
      table.bigIncrements('id')
      table.timestamp('finished_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable('database_backups')
  }
}
