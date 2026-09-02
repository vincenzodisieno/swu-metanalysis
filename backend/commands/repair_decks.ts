import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import CardManager from '#managers/card_manager'
import transactionService from '#services/transaction_service'

/**
 * The same names melee writes when nobody named their list; see UNNAMED_DECK in
 * scraper_manager. Repeated rather than imported because that constant is about
 * reading a page and this one is about a column already written - and the day a
 * new placeholder appears, only one of the two should change.
 */
const PLACEHOLDERS = ['Decklist', 'Deck', 'Deck List', 'Untitled', 'N/A', 'None']

/**
 * Applies to the archive what the import now does on the way in.
 *
 * Three fixes went into the readers at once - placeholder deck names, lists
 * with no MainDeck section, and a resolver that compared a normalised key
 * against a raw name - and none of them reach a row that was imported before
 * them. This is the one pass that does, and it is meant to be run once after
 * the deploy that carries them.
 *
 * Every step is idempotent, so running it twice costs a scan and changes
 * nothing.
 */
export default class RepairDecks extends BaseCommand {
  static commandName = 'decks:repair'
  static description = 'Clear placeholder deck names and re-attach every name the catalog can reach'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Report what would change and write nothing' })
  declare dryRun: boolean

  async run() {
    const trx = await db.transaction()

    try {
      const placeholders = await trx.rawQuery(
        `select count(*)::int as total from entries
         where leader_name = any(:names) or base_name = any(:names)`,
        { names: PLACEHOLDERS }
      )
      const affected = placeholders.rows[0]?.total ?? 0
      this.logger.info(`${affected} entries carry a placeholder as their leader or base`)

      const unresolvedBefore = await this.unresolvedCount(trx)
      this.logger.info(`${unresolvedBefore} names are attached to no card`)

      if (this.dryRun) {
        await trx.rollback()
        this.logger.info('dry run: nothing written')
        return
      }

      /*
       * The name goes, the entry stays. A player who registered without a list
       * still played the event, still has a standing and still has matches; it
       * is only the deck that was never there. Deleting the entry would take
       * their results with it.
       */
      await trx.rawQuery(
        `update entries
         set leader_name = 'Unknown', leader_card_id = null
         where leader_name = any(:names)`,
        { names: PLACEHOLDERS }
      )
      await trx.rawQuery(
        `update entries
         set base_name = 'Unknown', base_card_id = null
         where base_name = any(:names)`,
        { names: PLACEHOLDERS }
      )

      const relinked = await transactionService.runWithTrx(trx, () =>
        new CardManager().relinkByName()
      )

      const unresolvedAfter = await this.unresolvedCount(trx)
      await trx.commit()

      this.logger.success(
        `re-attached ${relinked.deckCards} deck cards, ${relinked.leaders} leaders, ` +
          `${relinked.bases} bases; unresolved names went from ${unresolvedBefore} to ${unresolvedAfter}`
      )
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  /** Distinct names carrying no card, whichever column they sit in. */
  private async unresolvedCount(trx: Awaited<ReturnType<typeof db.transaction>>): Promise<number> {
    /*
     * `Unknown` is excluded, and it is the whole reason this is a method.
     *
     * It is the marker for "there was no deck", written by the import and by
     * this command, and it is attached to no card by definition. Counted as a
     * name it swamps the figure - fifty-six thousand rows of it - and makes the
     * before/after read as if nothing had been fixed.
     */
    const rows = await trx.rawQuery(
      `select count(*)::int as total from (
         select distinct name from deck_cards where card_id is null and name <> 'Unknown'
         union
         select distinct leader_name from entries
           where leader_card_id is null and leader_name <> 'Unknown'
         union
         select distinct base_name from entries
           where base_card_id is null and base_name <> 'Unknown'
       ) as unresolved`
    )

    return rows.rows[0]?.total ?? 0
  }
}
