import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'articles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('locale').notNullable()
      table.string('slug').notNullable()
      table.string('title').notNullable()
      table.text('description').nullable()
      table.string('url').notNullable()
      table.timestamp('published_at').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Keyed on the pair, not on the publisher's own id: the same article is a
      // different row per language over there, and the import has to be able to
      // recognise one it has already stored when that id changes underneath it.
      table.unique(['locale', 'slug'])
      table.index(['locale', 'published_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
