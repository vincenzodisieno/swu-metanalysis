import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'deck_cards'

  /**
   * The printing melee linked this row to, kept rather than only used.
   *
   * The slug is read off the decklist page and resolved once, at import; the
   * card it chose was then the only trace left. That makes every later pass
   * over the archive weaker than the import was: re-resolving a row by name
   * alone cannot tell five Millennium Falcons apart, so a row that melee had
   * identified would quietly become unresolved again.
   *
   * Empty where the list was read from the plain-text block, or read before
   * this column existed. See meleeSlug.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('melee_slug').notNullable().defaultTo('')
      table.index(['melee_slug'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('melee_slug')
    })
  }
}
