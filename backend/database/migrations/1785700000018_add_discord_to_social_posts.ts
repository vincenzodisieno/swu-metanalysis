import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The same posts and stories, on Discord too.
 *
 * `discord_at` is apart from `state`, which is about Instagram: a post put out there by hand
 * still has to reach Discord at its hour, and the other way round. The channel is a webhook,
 * which is a credential, so it is encrypted with the application's key.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('social_posts', (table) => {
      table.timestamp('discord_at', { useTz: true }).nullable()
    })

    this.schema.createTable('social_channels', (table) => {
      table.increments('id')
      table.string('name', 100).notNullable()
      table.text('webhook').notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable('social_channels')
    this.schema.alterTable('social_posts', (table) => {
      table.dropColumn('discord_at')
    })
  }
}
