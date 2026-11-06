import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A wishlist's link, one per person, while it is out.
 *
 * Its own table rather than a column on users: the row exists only while the
 * link does, so withdrawing it is a delete and nothing about the account has
 * to know a link was ever made.
 */
export default class extends BaseSchema {
  protected tableName = 'wishlist_shares'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .unique()
        .references('users.id')
        .onDelete('CASCADE')
      table.string('token', 64).notNullable().unique()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
