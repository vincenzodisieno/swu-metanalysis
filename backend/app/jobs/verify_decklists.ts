import db from '@adonisjs/lucid/services/db'
import BaseJob from '#jobs/base_job'
import transactionService from '#services/transaction_service'
import type { JobOptions } from '@adonisjs/queue/types'
import DecklistAuditManager from '#managers/decklist_audit_manager'

type VerifyDecklistsPayload = {
  sample?: number
}

const DEFAULT_SAMPLE = 30

/**
 * The weekly question: does melee still say what we recorded?
 *
 * A scrape is not a contract. The page can change shape without anybody
 * announcing it, and the first sign would be a statistic nobody disputes - so
 * the archive is asked about itself on a schedule instead of being trusted until
 * a reader notices.
 *
 * It writes nothing, and it does not fail when it finds something: a divergence
 * is a result, and the run keeps it where the other runs are. Repairing it is
 * `decklists:reread` over the window that drifted, which is a decision rather
 * than a reflex - a page melee has restyled needs the reader fixed first.
 *
 * `default` queue, not `scraper`: it holds no browser, only forty ordinary
 * requests, and queueing behind an hour-long import would answer a question
 * about last week during the next one.
 */
export default class VerifyDecklists extends BaseJob<VerifyDecklistsPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const sample = Math.max(1, Math.trunc(this.payload?.sample ?? DEFAULT_SAMPLE))

    this.report({ status: 'running', progress: 5, message: `checking ${sample} lists` })

    const report = await this.reading(() =>
      new DecklistAuditManager().verifySample({
        sample,
        onProgress: (done, total) => {
          this.report({
            status: 'running',
            progress: 5 + Math.round((done / Math.max(1, total)) * 90),
            message: `${done}/${total}`,
          })
        },
      })
    )

    return {
      checked: report.checked,
      agreed: report.agreed,
      failed: report.failed,
      disagreed: report.divergent.length,
      /*
       * The divergences themselves, not just how many: a count tells somebody to
       * go looking, and the entry that disagrees is what they would go looking
       * for. Capped because a run where everything disagrees is a run where the
       * first ten say the same thing as the last hundred.
       */
      divergent: report.divergent.slice(0, 10),
    }
  }

  /**
   * A transaction that is always rolled back: the managers read through one, and
   * this job has nothing to write. Rolling back says so in the only way the
   * database can be told.
   */
  private async reading<T>(work: () => Promise<T>): Promise<T> {
    const trx = await db.transaction()
    try {
      const result = await transactionService.runWithTrx(trx, work)
      await trx.rollback()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
