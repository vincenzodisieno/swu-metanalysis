import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import MissingDataManager from '#managers/missing_data_manager'
import transactionService from '#services/transaction_service'

/**
 * Queues a re-import for every day whose decklists were published but never
 * read.
 *
 * The page repairs a day at a time, which suits the handful worth a click. This
 * is for the tail: ninety-odd days holding a few entries each, where clicking
 * ninety times is the reason nobody ever does it.
 *
 * One job per day rather than one job for everything: the import walks days
 * between its bounds, so a single job spanning two years would scrape every
 * afternoon in between to reach the eight that need it.
 */
export default class ReimportDecklists extends BaseCommand {
  static commandName = 'reimport:decklists'
  static description = 'Queue a re-import for every day with unread decklists'

  static options: CommandOptions = { startApp: true }

  @flags.number({ description: 'Stop after this many days' })
  declare limit: number

  @flags.number({
    description: 'Skip days holding fewer than this many broken entries',
    default: 1,
  })
  declare min: number

  @flags.boolean({ description: 'List what would be queued, and queue nothing' })
  declare dryRun: boolean

  async run() {
    const trx = await db.transaction()

    try {
      await transactionService.runWithTrx(trx, async () => {
        const manager = new MissingDataManager()
        const all = await manager.brokenDays(500)
        const days = all.filter((day) => day.entries >= this.min).slice(0, this.limit || undefined)

        const entries = days.reduce((total, day) => total + day.entries, 0)
        this.logger.info(`${days.length} days, ${entries} entries to recover`)

        for (const day of days) {
          if (this.dryRun) {
            this.logger.info(
              `  ${day.date}  ${String(day.entries).padStart(4)} entries  ${day.tournaments} tournaments`
            )
            continue
          }

          const job = await manager.repairDay(day.date)
          this.logger.info(`  ${day.date}  queued ${job?.jobId ?? 'nothing'}`)
        }

        /*
         * Committed even on a dry run, because a dry run wrote nothing: the
         * transaction is here so the queued rows land together, not to hold
         * anything back.
         */
        await trx.commit()

        if (this.dryRun) this.logger.warning('dry run: nothing was queued')
        else this.logger.success(`${days.length} jobs queued`)
      })
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
