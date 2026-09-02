import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_translations'

  /**
   * The normalised "name + translated subtitle", so a decklist written in a
   * language other than English can be resolved against the catalog.
   *
   * A card's name is the same everywhere - it is a proper noun - but its
   * subtitle is not, and a decklist names a card as both: `Luke Skywalker |
   * Ami Fidèle` reaches nothing under the English key. Stored rather than
   * computed on read, because it is what a lookup filters on.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('key').nullable()
      table.index(['key'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('key')
    })
  }
}
