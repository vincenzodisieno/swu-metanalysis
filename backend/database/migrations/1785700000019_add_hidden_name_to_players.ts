import { BaseSchema } from '@adonisjs/lucid/schema'

/** Who asked not to appear on the site; see hidden_players.ts. */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('players', (table) => {
      table.string('hidden_name', 64).nullable().unique()
    })
  }

  async down() {
    this.schema.alterTable('players', (table) => {
      table.dropColumn('hidden_name')
    })
  }
}
