import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'entries'

  /**
   * What the decklist page said about itself, recorded instead of guessed.
   *
   * Until now four different situations left the same trace - an entry with no
   * cards - and the coverage counted them together:
   *
   *   the player never published a list
   *   melee published one and marks it Not Valid
   *   we read the page and got fewer cards than melee says it holds
   *   we read it whole
   *
   * The first is the organiser's business, the second is the player's, and the
   * third is ours. A number that mixes them tells nobody what to do about it,
   * and the third one - a list read short - silently lowers every inclusion
   * percentage of its archetype.
   *
   * Defaults to `absent`, which is what a row written before this column knew:
   * the reread command fills in the truth. See DECK_STATES.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('deck_state').notNullable().defaultTo('absent')
      table.index(['deck_state'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('deck_state')
    })
  }
}
