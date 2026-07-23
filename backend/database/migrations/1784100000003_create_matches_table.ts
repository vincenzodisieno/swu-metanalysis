import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'matches'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('round_id')
        .unsigned()
        .references('id')
        .inTable('rounds')
        .onDelete('CASCADE')
        .notNullable()

      table.string('player_name').notNullable()
      table.string('player_leader').notNullable()
      table.string('player_base').notNullable()
      table.string('opponent_name').notNullable()
      table.string('opponent_leader').notNullable()
      table.string('opponent_base').notNullable()

      table.enum('winner', ['player', 'opponent', 'draw']).notNullable()
      table.integer('wins').notNullable()
      table.integer('losses').notNullable()
      table.integer('draws').notNullable()
      table.boolean('original').notNullable().defaultTo(true)

      table.string('player_decklist_url').nullable()
      table.jsonb('player_decklist_data').nullable()
      table.string('opponent_decklist_url').nullable()
      table.jsonb('opponent_decklist_data').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['round_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
