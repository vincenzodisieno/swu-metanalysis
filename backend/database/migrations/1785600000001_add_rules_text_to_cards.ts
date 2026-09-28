import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What a card says, which the catalog has never stored.
 *
 * Until now a card was its statistics - cost, power, hp, aspects - and its
 * picture. That is enough to count decks with and not enough to look a card up
 * with: a search that cannot see the text cannot find the card that gives a
 * Shield token, and a card page that cannot print it is a picture with a price
 * under it.
 *
 * The publisher sends all of this on every card of every page already; it was
 * being parsed and thrown away.
 */
export default class extends BaseSchema {
  protected tableName = 'cards'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      /* The plain text, not the `textStyled` HTML beside it: that markup
         carries <img> tags pointing at the publisher's own bucket for every
         aspect icon, so rendering it would put a foreign document in our page
         and a foreign request in the reader's browser. The icons are ours to
         draw from the plain text. */
      table.text('text').nullable()
      table.text('deploy_box').nullable()
      table.text('epic_action').nullable()
      /* Rulings and errata, which the publisher keeps per card and dates. */
      table.text('rules').nullable()
      table.jsonb('keywords').notNullable().defaultTo('[]')
      /* `unique` is a reserved word in SQL and a column named it would have to
         be quoted everywhere it appears. */
      table.boolean('is_unique').notNullable().defaultTo(false)
      table.integer('upgrade_power').nullable()
      table.integer('upgrade_hp').nullable()
      table.string('artist').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('text')
      table.dropColumn('deploy_box')
      table.dropColumn('epic_action')
      table.dropColumn('rules')
      table.dropColumn('keywords')
      table.dropColumn('is_unique')
      table.dropColumn('upgrade_power')
      table.dropColumn('upgrade_hp')
      table.dropColumn('artist')
    })
  }
}
