import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  /**
   * The guest door, and a count of who walks through it.
   *
   * One shared account rather than a session with no user: everything here
   * assumes a user exists - the transaction, the saved scope, the SSR guard -
   * and a second kind of session would mean touching the auth guard everywhere
   * for a reader who is only looking.
   *
   * `sign_ins` records that somebody got in and how, and deliberately nothing
   * else. No address, no agent string: the question is "does anyone use the
   * guest door", and an address answers "who", which is a different question
   * with a duty of care attached to it.
   */
  async up() {
    this.schema.alterTable('users', (table) => {
      table.boolean('is_guest').notNullable().defaultTo(false)
    })

    this.schema.createTable('sign_ins', (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      // How they got in: a password, the guest door, a confirmation link.
      table.string('kind').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Every question asked of this table is "how many, per day, by kind".
      table.index(['created_at'])
      table.index(['kind'])
    })
  }

  async down() {
    this.schema.dropTable('sign_ins')
    this.schema.alterTable('users', (table) => {
      table.dropColumn('is_guest')
    })
  }
}
