import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The slug melee links a card by, alongside the two keys we already normalise.
 *
 * Everything but letters and digits removed, name and subtitle joined by one
 * hyphen: `previzsla-strongwilledruler`. Kept in step with `#constants/cards`
 * (`meleeSlug`), which is what the importer writes it with; this expression is
 * only how the column is filled for the rows already stored.
 */
const SLUG = `
  regexp_replace(lower(split_part(name, '//', 1)), '[^a-z0-9]', '', 'g')
  || case
       when coalesce(subtitle, '') = '' then ''
       else '-' || regexp_replace(lower(subtitle), '[^a-z0-9]', '', 'g')
     end
`

export default class extends BaseSchema {
  protected tableName = 'cards'

  /**
   * A written name is not always an identifier: the catalog holds five
   * different cards called Millennium Falcon, all legal in the same format, and
   * a decklist that writes only that name cannot be resolved from its text. The
   * page melee publishes links each card by this slug, so it has already
   * decided which one - and matching that against the catalog is an index scan
   * rather than a guess.
   */
  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('melee_slug').notNullable().defaultTo('')
      table.index(['melee_slug'])
    })

    this.defer(async (db) => {
      await db.rawQuery(`update cards set melee_slug = ${SLUG}`)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('melee_slug')
    })
  }
}
