import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * Fields a decklist view needs to group and order the way the SWU deck sites
   * do: by type, then arena for units, then cost. swu-db already returns them,
   * the import was just dropping them.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('cost').nullable()
      table.jsonb('arenas').notNullable().defaultTo('[]')
      table.jsonb('traits').notNullable().defaultTo('[]')
      table.string('rarity').nullable()
      table.integer('power').nullable()
      table.integer('hp').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('cost')
      table.dropColumn('arenas')
      table.dropColumn('traits')
      table.dropColumn('rarity')
      table.dropColumn('power')
      table.dropColumn('hp')
    })
  }
}
