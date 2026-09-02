import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'loans'

  /**
   * Cards that are out of one collection and in someone else's hands.
   *
   * Recorded by the owner rather than requested by the borrower: what this
   * answers is "where are my cards", which is a fact the owner knows and the
   * borrower cannot be relied upon to enter. An approval flow would make every
   * loan wait on somebody who has already been handed the cards in person.
   *
   * The row survives the return - `returned_at` is set, the row is not deleted -
   * because "who had this in June" is the question a lending record exists to
   * answer.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('collection_item_id')
        .unsigned()
        .notNullable()
        .references('collection_items.id')
        .onDelete('CASCADE')
      // Denormalised from the item on purpose: the item can be deleted when the
      // last copy leaves the collection, and a loan whose lender is unknown is
      // worse than a loan whose item is.
      table.integer('lender_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table
        .integer('borrower_id')
        .unsigned()
        .notNullable()
        .references('users.id')
        .onDelete('CASCADE')

      table.integer('quantity').unsigned().notNullable().defaultTo(1)
      table.text('note').nullable()
      table.timestamp('lent_at').notNullable()
      table.timestamp('returned_at').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['lender_id'])
      table.index(['borrower_id'])
      // Every "how many of these are out" question filters on this.
      table.index(['collection_item_id', 'returned_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
