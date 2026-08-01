import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('decks', (table) => {
      table.increments('id')

      table.string('url').notNullable().unique()
      table.string('leader').notNullable()
      table.string('base').notNullable()
      table.jsonb('main_deck').notNullable().defaultTo('[]')
      table.jsonb('sideboard').notNullable().defaultTo('[]')

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.alterTable('matches', (table) => {
      table.dropColumn('player_decklist_url')
      table.dropColumn('player_decklist_data')
      table.dropColumn('opponent_decklist_url')
      table.dropColumn('opponent_decklist_data')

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
    })
  }

  async down() {
    this.schema.alterTable('matches', (table) => {
      table.dropColumn('player_deck_id')
      table.dropColumn('opponent_deck_id')

      table.string('player_decklist_url').nullable()
      table.jsonb('player_decklist_data').nullable()
      table.string('opponent_decklist_url').nullable()
      table.jsonb('opponent_decklist_data').nullable()
    })

    this.schema.dropTable('decks')
  }
}
