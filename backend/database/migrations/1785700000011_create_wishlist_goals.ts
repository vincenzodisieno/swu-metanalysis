import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A wishlist goal: "three of every card in Legends of the Force, any printing".
 *
 * A rule rather than a row per card, so what is missing is worked out against
 * the collection every time it is read and a card the reader already has never
 * appears. `set` null is every expansion. One goal per set and way of counting;
 * asking again changes how many copies it wants.
 */
export default class extends BaseSchema {
  protected tableName = 'wishlist_goals'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.string('set', 16).nullable()
      table.smallint('copies').notNullable()
      table.string('counting', 16).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.raw(
      `create unique index wishlist_goals_user_scope_unique
       on wishlist_goals (user_id, coalesce("set", ''), counting)`
    )
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
