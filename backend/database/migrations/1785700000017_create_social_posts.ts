import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The Instagram page: its posts and its stories, written down before they are drawn.
 *
 * `slot` is the hour of the day a post belongs to, or the champion a story is about, and is
 * what keeps a run tried again from writing the same thing twice. `key` is what the public
 * address of the pictures carries, because Instagram fetches them from us: nobody can guess
 * the pictures of a post that is not out yet. `subjects` is what it was about, so that the
 * next ones talk about something else.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('social_posts', (table) => {
      table.increments('id')
      table.date('day').notNullable()
      table.string('place', 8).notNullable()
      table.string('slot', 24).notNullable()
      table.string('kind', 16).notNullable()
      table.string('key', 32).notNullable().unique()
      table.jsonb('slides').notNullable()
      table.jsonb('subjects').notNullable()
      table.text('caption').notNullable()
      table.string('state', 12).notNullable().defaultTo('ready')
      table.text('error').nullable()
      table.string('container_id', 40).nullable()
      table.string('permalink', 300).nullable()
      table.timestamp('published_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
      table.unique(['day', 'place', 'slot'])
    })

    /** The one account the page publishes to. `token` is encrypted with the application's key. */
    this.schema.createTable('social_accounts', (table) => {
      table.increments('id')
      table.string('instagram_id', 40).notNullable()
      table.string('username', 60).notNullable()
      table.text('token').notNullable()
      table.timestamp('expires_at', { useTz: true }).notNullable()
      table.timestamp('refreshed_at', { useTz: true }).notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable('social_accounts')
    this.schema.dropTable('social_posts')
  }
}
