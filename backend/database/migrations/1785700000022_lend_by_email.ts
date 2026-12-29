import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A borrower is whoever the lender wrote down: an address, or a name.
 *
 * `borrower_id` is no longer who was lent to, only whose page shows it: the lender is never
 * told whether it is filled in, or lending would be a way to ask which addresses have an
 * account. So it may be empty beside either of the two, and empties by itself when the
 * account goes, without taking the lender's record with it.
 */
export default class extends BaseSchema {
  protected tableName = 'loans'

  async up() {
    this.schema.raw('alter table loans drop constraint if exists loans_one_borrower')
    this.schema.alterTable(this.tableName, (table) => {
      table.string('borrower_email', 254).nullable()
      table.dropForeign(['borrower_id'])
      table.foreign('borrower_id').references('users.id').onDelete('SET NULL')
    })
    this.schema.raw(
      `alter table loans add constraint loans_one_borrower
       check (borrower_name is null or borrower_email is null)`
    )
  }

  async down() {
    this.schema.raw('alter table loans drop constraint if exists loans_one_borrower')
    // Before this a member had no name beside them, and everybody else had one.
    this.schema.raw(`update loans set borrower_name = null where borrower_id is not null`)
    this.schema.raw(
      `update loans set borrower_name = coalesce(borrower_name, borrower_email, '?')
       where borrower_id is null`
    )
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('borrower_email')
      table.dropForeign(['borrower_id'])
      table.foreign('borrower_id').references('users.id').onDelete('CASCADE')
    })
    this.schema.raw(
      `alter table loans add constraint loans_one_borrower
       check ((borrower_id is null) <> (borrower_name is null))`
    )
  }
}
