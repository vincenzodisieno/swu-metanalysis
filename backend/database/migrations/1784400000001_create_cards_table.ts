import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cards'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('set').notNullable()
      table.string('number').notNullable()
      table.string('name').notNullable()
      table.string('subtitle').nullable()
      table.string('type').notNullable()
      table.jsonb('aspects').notNullable().defaultTo('[]')
      table.string('front_art').notNullable()
      table.string('back_art').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      // A printing is identified by set + number; the import upserts on it.
      table.unique(['set', 'number'])
      // Decklists reference cards by name only, so that is the lookup path.
      table.index(['name'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
