import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'deck_cards'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      /*
       * Set by hand for this one slot, and therefore not the reread's to
       * overwrite. A name melee itself could not place - a card typed from
       * memory, a note the player left in the sideboard - has no rule that
       * reaches it and no business becoming a permanent alias: the answer is
       * true of this list and of no other.
       */
      table.boolean('manual').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('manual')
    })
  }
}
