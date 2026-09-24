import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import DecklistAuditManager from '#managers/decklist_audit_manager'
import transactionService from '#services/transaction_service'
import { isIsoDate } from '#constants/weeks'

/**
 * Reads a sample of stored lists from melee again and says where the archive
 * disagrees with the page; see DecklistAuditManager.verifySample.
 *
 * The same check runs on its own every week as a job. This is the way to ask it
 * now, and to ask it of a particular window - the one an import touched, when
 * something about that import looked wrong.
 */
export default class VerifyDecklists extends BaseCommand {
  static commandName = 'decklists:verify'
  static description = 'Read a sample of stored lists again and report where they disagree'

  static options: CommandOptions = { startApp: true }

  @flags.number({ description: 'How many lists to check', default: 40 })
  declare sample: number

  @flags.string({ description: 'First tournament day to sample from, as YYYY-MM-DD' })
  declare from?: string

  @flags.string({ description: 'Last tournament day to sample from, as YYYY-MM-DD' })
  declare to?: string

  async run() {
    for (const [name, value] of [
      ['from', this.from],
      ['to', this.to],
    ] as const) {
      if (value && !isIsoDate(value)) {
        this.logger.error(`--${name} must be a day as YYYY-MM-DD, got "${value}"`)
        return
      }
    }

    const trx = await db.transaction()

    try {
      const report = await transactionService.runWithTrx(trx, () =>
        new DecklistAuditManager().verifySample({
          sample: this.sample,
          from: this.from,
          to: this.to,
          onProgress: (done, total) => {
            if (done % 20 === 0 || done === total) this.logger.info(`  ${done}/${total}`)
          },
        })
      )
      await trx.rollback()

      if (report.checked === 0) {
        this.logger.info('No list to check in that window.')
        return
      }

      for (const one of report.divergent) {
        this.logger.warning(`entry ${one.entryId} — ${one.url}`)
        for (const note of one.notes) this.logger.warning(`    ${note}`)
      }

      this.logger.info('')
      this.logger.info(
        `${report.agreed} agree, ${report.divergent.length} disagree` +
          (report.failed > 0 ? `, ${report.failed} could not be fetched` : '')
      )

      if (report.divergent.length > 0) {
        this.logger.error(
          'Reread the window those entries fall in, then run this again: a page that ' +
            'now reads differently means every list imported since reads differently too.'
        )
        this.exitCode = 1
      }
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
