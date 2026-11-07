import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Every wish and every wishlist link, deleted, at the owner's request.
 *
 * The add-from-the-catalog of 1.19.0 wrote one wish per card on screen,
 * including the cards a reader already had three of, so the lists it filled
 * were mostly cards nobody was missing. Goals replace it; the lists are started
 * again rather than sorted through.
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      await db.rawQuery('delete from wishlist_items')
      await db.rawQuery('delete from wishlist_shares')
    })
  }

  // Nothing to put back: the rows are gone.
  async down() {}
}
