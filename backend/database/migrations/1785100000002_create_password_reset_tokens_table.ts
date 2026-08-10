import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'password_reset_tokens'

  /**
   * Backs both the invitation a new account is created with and an ordinary
   * forgotten-password reset: the two differ only in how long the link lives
   * and what the mail says, so one table with a `type` beats two that would
   * have to be kept in step.
   *
   * Only the hash is stored. The row is readable by anyone who can read the
   * database, and a plaintext token there would be a standing password reset
   * for every account that has an open invitation.
   */
  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.string('token_hash').notNullable().unique()
      table.string('type').notNullable()
      table.timestamp('expires_at').notNullable()
      // Set on use rather than deleting the row: a second click on the same
      // link has to be told the link is spent, which a missing row cannot say.
      table.timestamp('used_at').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['user_id'])
    })

    // A user invited by mail has no password until they choose one, and the
    // column cannot hold "none" while it is not nullable.
    this.schema.alterTable('users', (table) => {
      table.string('password').nullable().alter()
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => {
      table.string('password').notNullable().alter()
    })

    this.schema.dropTable(this.tableName)
  }
}
