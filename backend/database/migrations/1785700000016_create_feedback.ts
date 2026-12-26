import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What readers report and ask for.
 *
 * `message` is what they wrote and stays between them and whoever runs the site: it may
 * carry a name or an address. `title` is the public one, written by whoever publishes it,
 * and an item without one is on nobody else's page.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('feedback', (table) => {
      table.increments('id')
      table.string('kind', 12).notNullable()
      table.text('message').notNullable()
      table.string('contact', 254).nullable()
      table.string('path', 300).nullable()
      table.string('locale', 5).notNullable()
      table.string('agent', 300).nullable()
      table.integer('user_id').unsigned().nullable().references('users.id').onDelete('SET NULL')
      table.string('state', 12).notNullable().defaultTo('new')
      table.string('title', 160).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.index(['state', 'created_at'])
    })

    this.schema.createTable('feedback_votes', (table) => {
      table.increments('id')
      table
        .integer('feedback_id')
        .unsigned()
        .notNullable()
        .references('feedback.id')
        .onDelete('CASCADE')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.timestamp('created_at', { useTz: true })

      table.unique(['feedback_id', 'user_id'])
    })
  }

  async down() {
    this.schema.dropTable('feedback_votes')
    this.schema.dropTable('feedback')
  }
}
