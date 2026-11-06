import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The cards somebody wants, and how many of each.
 *
 * Keyed by the card's normalised name rather than by a printing or a card row:
 * a wish is "three Vanquish", not a set and a number, and a reprint in a later
 * expansion is the same wish. `card_id` is only the row it is drawn with.
 *
 * `quantity` is how many copies the reader wants to own in all, not how many
 * more to buy - so what is still missing is worked out against the collection
 * every time the list is read, and marking a copy as owned shortens the list
 * without anybody having to come back and edit it.
 */
export default class extends BaseSchema {
  protected tableName = 'wishlist_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.integer('card_id').unsigned().notNullable().references('cards.id').onDelete('CASCADE')
      table.string('card_key').notNullable()
      table.integer('quantity').unsigned().notNullable().defaultTo(1)
      table.text('note').nullable()
      // Where the wish came from - an archetype, a saved list - when it came from one.
      table.string('source', 200).nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['user_id', 'card_key'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
