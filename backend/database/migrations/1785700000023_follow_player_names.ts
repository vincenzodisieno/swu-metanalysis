import { BaseSchema } from '@adonisjs/lucid/schema'

/** Players who change name on melee stay one player here; see player_joins.ts. */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('players', (table) => {
      table.string('username').nullable()
      table.timestamp('checked_at', { useTz: true }).nullable()
    })
    // Only who arrives from now on is looked up one by one: the others are met again by
    // reading the names of the tournaments they played.
    this.defer(async (db) => {
      await db.from('players').update({ checked_at: new Date() })
    })

    this.schema.alterTable('tournaments', (table) => {
      table.timestamp('names_read_at', { useTz: true }).nullable()
    })

    this.schema.createTable('player_joins', (table) => {
      table.increments('id')
      // No references: the row joined is gone, and one that stayed may be joined in its turn.
      table.integer('player_id').notNullable().index()
      table.integer('joined_id').notNullable().index()
      table.jsonb('player_was').nullable()
      table.jsonb('joined_was').nullable()
      table.integer('former_id').notNullable()
      table.jsonb('former_tournaments').notNullable()
      table.timestamp('undone_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).nullable()
    })
  }

  async down() {
    this.schema.dropTable('player_joins')
    this.schema.alterTable('tournaments', (table) => {
      table.dropColumn('names_read_at')
    })
    this.schema.alterTable('players', (table) => {
      table.dropColumn('checked_at')
      table.dropColumn('username')
    })
  }
}
