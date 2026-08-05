import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import CardManager from '#managers/card_manager'
import transactionService from '#services/transaction_service'

type ImportSwuCardsPayload = {
  /** Comma-separated set codes; defaults to every released set. */
  sets?: string
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

export default class ImportSwuCards extends BaseJob<ImportSwuCardsPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const manager = new CardManager()
    const sets = this.resolveSets()

    let imported = 0
    const failed: { set: string; reason: string }[] = []
    const bySet: { set: string; imported: number; skipped: number; cards: string[] }[] = []

    for (const [index, set] of sets.entries()) {
      this.report({
        status: 'running',
        progress: Math.round((index / sets.length) * 100),
        message: `importing set ${set} (${index + 1}/${sets.length})`,
      })

      // A set per transaction, so one bad response does not discard the rest.
      const trx = await db.transaction()
      try {
        const result = await transactionService.runWithTrx(trx, () => manager.importSet(set))
        await trx.commit()
        imported += result.imported
        bySet.push({ set, imported: result.imported, skipped: result.skipped, cards: result.cards })
      } catch (error) {
        await trx.rollback()
        failed.push({ set, reason: errorMessage(error) })
        console.error(`Failed to import set ${set}: ${errorMessage(error)}`)
      }
    }

    return { imported, failedCount: failed.length, failed, sets, bySet }
  }

  private resolveSets(): string[] {
    const requested = this.payload.sets
      ?.split(',')
      .map((set) => set.trim().toUpperCase())
      .filter(Boolean)

    return requested?.length ? requested : [...CardManager.sets]
  }
}
