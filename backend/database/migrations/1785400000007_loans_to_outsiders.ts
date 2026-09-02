import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'loans'

  /**
   * A borrower is either an account here or a name written down.
   *
   * Not everyone who plays cards wants a login, and refusing to record a loan
   * because the person will not register makes the register wrong rather than
   * making them register - the cards leave the folder either way, and a lending
   * record that omits the loans it disapproves of is not one.
   *
   * Exactly one of the two, enforced in the database: a row with both would
   * have two answers to "who has this", and a row with neither would have none.
   * Only a member's loan shows up on their own page, which is the difference
   * the choice buys.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('borrower_id').unsigned().nullable().alter()
      table.string('borrower_name').nullable()
    })

    this.schema.raw(
      `alter table loans add constraint loans_one_borrower
       check ((borrower_id is null) <> (borrower_name is null))`
    )
  }

  async down() {
    this.schema.raw(`alter table loans drop constraint if exists loans_one_borrower`)
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('borrower_name')
    })
  }
}
