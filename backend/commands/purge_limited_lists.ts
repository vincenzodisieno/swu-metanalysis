import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'

/**
 * Clears the deck data that earlier imports recorded for Limited events.
 *
 * The import no longer writes any - see the Limited branch in
 * TournamentManager.createEntries - so this is only ever for what is already
 * stored. What melee publishes for a sealed or drafted event is the pool a
 * player opened rather than a deck they chose, and it is wrong often enough that
 * the few entries carrying any are worth less than the archetype counts they
 * leak into.
 *
 * The entries themselves stay: a Limited event still has players, standings and
 * matches, and those are the part that was never in question.
 */
export default class PurgeLimitedLists extends BaseCommand {
  static commandName = 'purge:limited-lists'
  static description = 'Drop deck data recorded for Limited tournaments'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Report what would go, and delete nothing' })
  declare dryRun: boolean

  async run() {
    const trx = await db.transaction()

    try {
      await transactionService.runWithTrx(trx, async () => {
        const scope = `select e.id from entries e
                       join tournaments t on t.id = e.tournament_id
                       where t.format = 'Limited'`

        const counts = await trx.rawQuery(
          `select
             (select count(*) from deck_cards where entry_id in (${scope}))::int as cards,
             (select count(*) from entries e
              join tournaments t on t.id = e.tournament_id
              where t.format = 'Limited'
                and (e.decklist_url is not null
                     or e.leader_card_id is not null
                     or e.base_card_id is not null
                     or e.leader_name <> 'Unknown'
                     or e.base_name <> 'Unknown'))::int as entries,
             (select count(*) from tournaments where format = 'Limited')::int as tournaments`
        )

        const row = (counts.rows as Record<string, unknown>[])[0]
        const cards = Number(row?.cards ?? 0)
        const entries = Number(row?.entries ?? 0)

        this.logger.info(
          `${Number(row?.tournaments ?? 0)} Limited tournaments: ` +
            `${cards} deck cards and ${entries} entries carry deck data`
        )

        if (this.dryRun) {
          await trx.rollback()
          this.logger.warning('dry run: nothing was deleted')
          return
        }

        if (cards === 0 && entries === 0) {
          await trx.commit()
          this.logger.success('nothing to clear')
          return
        }

        await trx.rawQuery(`delete from deck_cards where entry_id in (${scope})`)

        /*
         * Blanked to the 'Unknown' pair rather than nulled: that is what every
         * meta query already reads as "no archetype", and the columns are not
         * nullable anyway.
         */
        await trx.rawQuery(
          `update entries e
             set decklist_url = null,
                 leader_card_id = null,
                 base_card_id = null,
                 leader_name = 'Unknown',
                 base_name = 'Unknown'
           from tournaments t
          where t.id = e.tournament_id and t.format = 'Limited'`
        )

        await trx.commit()
        this.logger.success(`cleared ${cards} deck cards across ${entries} entries`)
      })
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
