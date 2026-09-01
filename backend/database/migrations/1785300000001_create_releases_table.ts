import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'releases'

  /**
   * One row per version of the site, filled from the changelog files at boot.
   *
   * The changelog is the source and this table is its index: the reason to
   * persist it at all is `announced_at`, which is what stops the same version
   * being posted to Discord once per container every time the stack restarts.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('version').notNullable().unique()
      table.date('released_on').notNullable()
      // Every locale's notes in one row, keyed by locale. A row per language
      // would let a version exist in Italian and not in English, which is a
      // state nothing here wants to reason about: the reader gets the locale
      // they asked for or the one the changelog was written in.
      table.jsonb('notes').notNullable()
      table.timestamp('announced_at').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['released_on'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
