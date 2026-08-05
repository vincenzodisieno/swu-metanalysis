import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * One row per player per tournament — the thing a decklist, a standing and
 * every match of theirs all point at.
 *
 * Before this, the same facts were written in three places: the archetype was
 * denormalised onto every match (twice per match, since a match is stored from
 * both sides), the standing lived in a `leaderboard` JSON column that was
 * joined back by matching player names as strings, and the decklist was a
 * `decks` row keyed by its melee URL. An entry replaces all three.
 *
 * DESTRUCTIVE: matches, decks and the leaderboard cannot be rebuilt into
 * entries by SQL alone — a match knows a player's archetype but not which
 * standing it belongs to. Any database with tournament data in it must be
 * re-imported after this migration.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('entries', (table) => {
      table.increments('id')

      table
        .integer('tournament_id')
        .unsigned()
        .notNullable()
        .references('tournaments.id')
        .onDelete('CASCADE')
      table
        .integer('player_id')
        .unsigned()
        .notNullable()
        .references('players.id')
        .onDelete('CASCADE')

      // Null when the player appears in the pairings but not in the standings.
      table.integer('rank').nullable()

      // The archetype as the source spelled it, kept whether or not it resolves
      // to a printing: a leader missing from the catalog still has to count
      // towards the meta, and this is the only record of what was played.
      table.string('leader_name').notNullable()
      table.string('base_name').notNullable()
      table
        .integer('leader_card_id')
        .unsigned()
        .nullable()
        .references('cards.id')
        .onDelete('SET NULL')
      table
        .integer('base_card_id')
        .unsigned()
        .nullable()
        .references('cards.id')
        .onDelete('SET NULL')

      // Null when the player never published a list.
      table.string('decklist_url').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['tournament_id', 'player_id'])
      table.index(['leader_card_id'])
      table.index(['base_card_id'])
    })

    this.schema.alterTable('deck_cards', (table) => {
      table.dropColumn('deck_id')
      table
        .integer('entry_id')
        .unsigned()
        .notNullable()
        .references('entries.id')
        .onDelete('CASCADE')
      table.unique(['entry_id', 'zone', 'name'])
    })

    this.schema.alterTable('matches', (table) => {
      table.dropColumn('player_leader')
      table.dropColumn('player_base')
      table.dropColumn('opponent_leader')
      table.dropColumn('opponent_base')
      table.dropColumn('player_deck_id')
      table.dropColumn('opponent_deck_id')
      table.dropColumn('player_id')
      table.dropColumn('opponent_player_id')

      // Null on a BYE, which is a real pairing with nobody on the other side.
      table.integer('entry_id').unsigned().nullable().references('entries.id').onDelete('CASCADE')
      table
        .integer('opponent_entry_id')
        .unsigned()
        .nullable()
        .references('entries.id')
        .onDelete('CASCADE')

      table.index(['entry_id'])
      table.index(['opponent_entry_id'])
    })

    this.schema.dropTable('decks')

    this.schema.alterTable('tournaments', (table) => {
      table.dropColumn('leaderboard')
    })
  }

  async down() {
    this.schema.alterTable('tournaments', (table) => {
      table.jsonb('leaderboard').notNullable().defaultTo('[]')
    })

    this.schema.createTable('decks', (table) => {
      table.increments('id')
      table.string('url').notNullable().unique()
      table.string('leader').notNullable()
      table.string('base').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.alterTable('matches', (table) => {
      table.dropColumn('entry_id')
      table.dropColumn('opponent_entry_id')
      table.string('player_leader').notNullable().defaultTo('')
      table.string('player_base').notNullable().defaultTo('')
      table.string('opponent_leader').notNullable().defaultTo('')
      table.string('opponent_base').notNullable().defaultTo('')
      table.integer('player_deck_id').unsigned().nullable().references('decks.id')
      table.integer('opponent_deck_id').unsigned().nullable().references('decks.id')
      table.integer('player_id').unsigned().nullable().references('players.id')
      table.integer('opponent_player_id').unsigned().nullable().references('players.id')
    })

    this.schema.alterTable('deck_cards', (table) => {
      table.dropColumn('entry_id')
      table.integer('deck_id').unsigned().notNullable().references('decks.id').onDelete('CASCADE')
    })

    this.schema.dropTable('entries')
  }
}
