import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The day the lender expects the copies back, when they said one.
 *
 * A date rather than a time: a loan is agreed as "bring it to Friday's
 * tournament", and a deadline at 00:00 UTC would turn into the day before for
 * anyone east of it. Nullable because most loans between friends have none,
 * and a loan with no date is never late.
 */
export default class extends BaseSchema {
  protected tableName = 'loans'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.date('due_on').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('due_on')
    })
  }
}
