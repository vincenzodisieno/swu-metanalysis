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

      table
        .integer('player_id')
        .unsigned()
        .references('id')
        .inTable('players')
        .onDelete('SET NULL')
        .nullable()
      table
        .integer('opponent_player_id')
        .unsigned()
        .references('id')
        .inTable('players')
        .onDelete('SET NULL')
        .nullable()

      table.string('player_leader').notNullable()
      table.string('player_base').notNullable()
      table.string('opponent_leader').notNullable()
      table.string('opponent_base').notNullable()

      table
        .integer('player_deck_id')
        .unsigned()
        .references('id')
        .inTable('decks')
        .onDelete('SET NULL')
        .nullable()
      table
        .integer('opponent_deck_id')
        .unsigned()
        .references('id')
        .inTable('decks')
        .onDelete('SET NULL')
        .nullable()

      table.enum('winner', ['player', 'opponent', 'draw']).notNullable()
      table.integer('wins').notNullable()
      table.integer('losses').notNullable()
      table.integer('draws').notNullable()
      table.boolean('original').notNullable().defaultTo(true)

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['round_id'])
      table.index(['player_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
