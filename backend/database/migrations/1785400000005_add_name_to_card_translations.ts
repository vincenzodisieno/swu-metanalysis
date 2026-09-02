import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'card_translations'

  /**
   * The card's name in this language, and that name on its own, normalised.
   *
   * A name is not always the same across languages: `Admiral Ackbar` is
   * `Almirante Ackbar` in Spanish and `Amiral Ackbar` in French, because the
   * rank is a word and words get translated. Only the personal name survives.
   *
   * `name_key` is the name without its subtitle, which is how half the sources
   * write a card - and without it a Spanish list saying just `Almirante Ackbar`
   * reaches nothing, since the stored key carries the subtitle too.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('name').nullable()
      table.string('name_key').nullable()
      table.index(['name_key'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('name')
      table.dropColumn('name_key')
    })
  }
}
