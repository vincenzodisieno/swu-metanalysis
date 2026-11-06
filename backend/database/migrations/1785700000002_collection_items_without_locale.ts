import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A copy's language is something the owner says, not something the app
 * guesses.
 *
 * Until now every copy had one, and when nobody picked it was the language the
 * site was being read in: an Italian reader counting an English binder recorded
 * a binder of Italian cards. Those values describe the interface, not the
 * cards, so they are dropped rather than kept as if somebody had chosen them.
 *
 * Dropping them can leave one person with two rows of the same printing, once
 * "English" and once "Italiano". They become one row holding both counts, and
 * the loans that pointed at the row that goes now point at the one that stays.
 *
 * The uniqueness moves to an index over `coalesce(locale, '')`, because a plain
 * unique constraint treats two NULLs as different and would let the same
 * printing in no language be written twice.
 */
export default class extends BaseSchema {
  protected tableName = 'collection_items'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['user_id', 'card_variant_id', 'locale'])
      table.string('locale').nullable().alter()
    })

    // In this order: the counts are added up before the rows they come from go.
    const groups = `select user_id, card_variant_id, min(id) as keep,
        sum(quantity)::int as quantity,
        string_agg(distinct note, ' · ') filter (where note <> '') as note
      from collection_items group by user_id, card_variant_id having count(*) > 1`

    this.defer(async (db) => {
      await db.rawQuery(
        `update loans l set collection_item_id = m.keep
         from collection_items ci
         join (${groups}) m on m.user_id = ci.user_id and m.card_variant_id = ci.card_variant_id
         where l.collection_item_id = ci.id and ci.id <> m.keep`
      )
      await db.rawQuery(
        `update collection_items ci set quantity = m.quantity, note = m.note
         from (${groups}) m where ci.id = m.keep`
      )
      await db.rawQuery(
        `delete from collection_items ci using (${groups}) m
         where ci.user_id = m.user_id and ci.card_variant_id = m.card_variant_id and ci.id <> m.keep`
      )
      await db.rawQuery(`update collection_items set locale = null`)
      await db.rawQuery(
        `create unique index collection_items_user_printing_locale_unique
         on collection_items (user_id, card_variant_id, coalesce(locale, ''))`
      )
    })
  }

  /** The languages are gone for good; going back files every copy as English. */
  async down() {
    this.defer(async (db) => {
      await db.rawQuery(`drop index if exists collection_items_user_printing_locale_unique`)
      await db.rawQuery(`update collection_items set locale = 'en' where locale is null`)
    })

    this.schema.alterTable(this.tableName, (table) => {
      table.string('locale').notNullable().alter()
      table.unique(['user_id', 'card_variant_id', 'locale'])
    })
  }
}
