import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  /**
   * Every account that already exists is verified by this migration.
   *
   * Verification is a gate on signing up from the open form, not a claim about
   * addresses that were already on file: an administrator typed those, or their
   * owner opened an invitation link to reach them. Defaulting them to unverified
   * would lock out everyone who has an account today, the superuser included.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('email_verified_at').nullable()
    })

    this.defer(async (db) => {
      await db.from(this.tableName).update({ email_verified_at: db.knexRawQuery('now()') })
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('email_verified_at')
    })
  }
}
