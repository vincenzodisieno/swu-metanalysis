import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The same text, in the reader's language.
 *
 * The publisher translates the rules text of every card it publishes, and the
 * import already walks each language to collect names and subtitles - the text
 * arrives on the same rows and was being dropped. Without it an Italian card
 * page is an Italian name over an English paragraph, which is the half-language
 * that makes a page feel machine-made.
 *
 * Nullable, and read with the card's own English as the fallback: a set is
 * translated some weeks after it is released, and a card the language has no
 * text for should read in English rather than read empty.
 */
export default class extends BaseSchema {
  protected tableName = 'card_translations'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.text('text').nullable()
      table.text('deploy_box').nullable()
      table.text('epic_action').nullable()
      table.jsonb('keywords').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('text')
      table.dropColumn('deploy_box')
      table.dropColumn('epic_action')
      table.dropColumn('keywords')
    })
  }
}
