import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import PriceManager, { type PriceImportResult } from '#managers/price_manager'
import transactionService from '#services/transaction_service'

type ImportCardPricesPayload = {
  /** Comma-separated set codes; defaults to every set the catalog holds. */
  sets?: string
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Prices move daily, so this is meant to be scheduled rather than run by hand.
 * It is idempotent: every row is keyed on card, source and finish, so a second
 * run the same day overwrites rather than accumulating a history.
 */
export default class ImportCardPrices extends BaseJob<ImportCardPricesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const manager = new PriceManager()
    const sets = this.payload.sets
      ?.split(',')
      .map((set) => set.trim())
      .filter(Boolean)

    const targets = await this.inTransaction(() => manager.targets(sets))
    // Asked once: every set in this run belongs to the same daily build, and a
    // run that straddled a publish would otherwise stamp two different days.
    const publishedAt = await manager.publishedAt()

    let imported = 0
    let cards = 0
    let otherPrintings = 0
    let unmatched = 0
    const failed: { set: string; reason: string }[] = []
    const bySet: PriceImportResult[] = []

    for (const [index, target] of targets.entries()) {
      this.report({
        status: 'running',
        progress: Math.round((index / targets.length) * 100),
        message: `pricing set ${target.set} (${index + 1}/${targets.length})`,
      })

      try {
        // A set per transaction, so one bad response does not discard the rest.
        const result = await this.inTransaction(() => manager.importSet(target, publishedAt))
        imported += result.imported
        cards += result.cards
        otherPrintings += result.otherPrintings
        unmatched += result.unmatched
        bySet.push(result)
      } catch (error) {
        failed.push({ set: target.set, reason: errorMessage(error) })
        console.error(`Failed to price set ${target.set}: ${errorMessage(error)}`)
      }
    }

    return {
      /** The day the market was measured, which is what the readings are stamped with. */
      publishedAt: publishedAt.toISODate(),
      imported,
      cards,
      otherPrintings,
      unmatched,
      failedCount: failed.length,
      failed,
      bySet,
    }
  }

  /** A job runs outside a request, so nothing has opened one; see transaction_service. */
  private async inTransaction<T>(work: () => Promise<T>): Promise<T> {
    const trx = await db.transaction()
    try {
      const result = await transactionService.runWithTrx(trx, work)
      await trx.commit()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
