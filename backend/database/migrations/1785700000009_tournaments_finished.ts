import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Whether melee had closed every round when the event was last read.
 *
 * The import takes the standings of the last round that publishes any, which
 * during an event is a round still being played: whoever led after round four
 * was filed as the winner, and every cut, conversion and title read the same
 * half-finished table.
 *
 * True for the rows already here, which is what they were taken to be until
 * now; the rolling import reads recent events again, and that is what corrects
 * one that was still running.
 */
export default class extends BaseSchema {
  protected tableName = 'tournaments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('finished').notNullable().defaultTo(true)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('finished')
    })
  }
}
