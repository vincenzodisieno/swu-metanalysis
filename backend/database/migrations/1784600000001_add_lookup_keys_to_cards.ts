import { BaseSchema } from '@adonisjs/lucid/schema'

const KEY = `trim(regexp_replace(lower(name || ' ' || coalesce(subtitle, '')), '[^a-z0-9]+', ' ', 'g'))`
const NAME_KEY = `trim(regexp_replace(lower(name), '[^a-z0-9]+', ' ', 'g'))`

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * Decklists name a card as "Name | Subtitle" and standings as "Name,
   * Subtitle", so resolving one against the catalog meant a regexp_replace over
   * every row on every lookup — an expression Postgres cannot index. Storing
   * the normalised keys turns that into an index scan. Both are stored because
   * a decklist may or may not carry the subtitle.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('key').notNullable().defaultTo('')
      table.string('name_key').notNullable().defaultTo('')
      table.index(['key'])
      table.index(['name_key'])
    })

    this.defer(async (db) => {
      await db.rawQuery(`update cards set key = ${KEY}, name_key = ${NAME_KEY}`)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('key')
      table.dropColumn('name_key')
    })
  }
}
