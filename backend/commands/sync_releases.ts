import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import ReleaseManager from '#managers/release_manager'
import transactionService from '#services/transaction_service'

/**
 * Publishes the changelog: run by the container entrypoint on every start, and
 * by hand when an announcement has to be retried.
 *
 * It never exits non-zero. The entrypoint runs under `set -e`, so a changelog
 * with a heading nobody proofread would otherwise stop the API from starting -
 * a release note is not worth an outage.
 */
export default class SyncReleases extends BaseCommand {
  static commandName = 'release:sync'
  static description = 'Read the changelog files, record every version and announce the new ones'

  static options: CommandOptions = { startApp: true }

  async run() {
    const trx = await db.transaction()

    try {
      const result = await transactionService.runWithTrx(trx, () => new ReleaseManager().sync())
      await trx.commit()

      this.logger.info(
        `releases: ${result.created.length} new, ${result.updated.length} refreshed` +
          (result.announced.length ? `, announced ${result.announced.join(', ')}` : '')
      )
    } catch (error) {
      await trx.rollback()
      this.logger.error(
        `could not sync the releases: ${error instanceof Error ? error.message : error}`
      )
    }
  }
}
