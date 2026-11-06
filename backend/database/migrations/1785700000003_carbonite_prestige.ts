import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Secrets of Power's Carbonite serialized prestiges, filed under the prestige.
 *
 * The publisher sends them with no variant type, so the import read them as
 * `Standard` and the catalog listed a rose gold Senator Chuchi among her plain
 * printings - see UNLISTED_EXPANSION_VARIANTS, which reads them right from now
 * on. The rows already imported are relabelled here rather than waiting for the
 * next import, by the kind in their art's serial code, which is the only place
 * the stored row still carries it. The copies people own stay on the same rows.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      for (const [kind, label] of [
        ['36', 'Serialized Prestige Rose Gold'],
        ['37', 'Serialized Prestige Gold'],
      ]) {
        await db.rawQuery(
          `update card_variants set variant_type = ?
           where variant_type = 'Standard' and front_art ~ ?`,
          [label, `/card_[0-9]{2}${kind}[0-9]{3,4}_`]
        )
      }
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery(
        `update card_variants set variant_type = 'Standard'
         where variant_type in ('Serialized Prestige Rose Gold', 'Serialized Prestige Gold')`
      )
    })
  }
}
