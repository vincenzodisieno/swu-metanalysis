import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What a reader keeps an eye on, and which player of the archive they are.
 *
 * A row follows either a player or a deck, never both. The deck is kept by the two
 * names the whole site knows it by, because an archetype has no row of its own.
 *
 * The weekly mail is off until somebody asks for it: the language they asked in is what
 * says they did, and `weekly_mail_week` is the last week written to them about, so that
 * a job run twice does not write twice.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('follows', (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.integer('player_id').unsigned().nullable().references('players.id').onDelete('CASCADE')
      table.string('leader').nullable()
      table.string('base').nullable()
      table.timestamp('created_at')

      table.unique(['user_id', 'player_id'])
      table.unique(['user_id', 'leader', 'base'])
      table.check(
        '(player_id is not null) <> (leader is not null and base is not null)',
        [],
        'follows_one_thing'
      )
    })

    this.schema.alterTable('users', (table) => {
      table.integer('player_id').unsigned().nullable().references('players.id').onDelete('SET NULL')
      table.string('weekly_mail_locale', 5).nullable()
      table.date('weekly_mail_week').nullable()
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => {
      table.dropColumns('player_id', 'weekly_mail_locale', 'weekly_mail_week')
    })
    this.schema.dropTable('follows')
  }
}
