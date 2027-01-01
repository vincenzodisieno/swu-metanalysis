import { BaseSchema } from '@adonisjs/lucid/schema'

/** What melee did not answer about waits behind the rest; see FollowPlayerNames. */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('players', (table) => {
      table.timestamp('check_failed_at', { useTz: true }).nullable()
    })
    this.schema.alterTable('tournaments', (table) => {
      table.timestamp('names_failed_at', { useTz: true }).nullable()
    })
  }

  async down() {
    this.schema.alterTable('tournaments', (table) => {
      table.dropColumn('names_failed_at')
    })
    this.schema.alterTable('players', (table) => {
      table.dropColumn('check_failed_at')
    })
  }
}
