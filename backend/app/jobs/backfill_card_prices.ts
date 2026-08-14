import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import PriceManager, { type BackfillDayResult } from '#managers/price_manager'
import transactionService from '#services/transaction_service'

type BackfillCardPricesPayload = {
  /** Inclusive ISO dates; defaults to the last month. */
  dateFrom?: string
  dateTo?: string
  /**
   * A window ending yesterday, for a schedule: stored dates would have it
   * re-reading the same fixed month for ever, while what a weekly run is for is
   * the days that have gone by since the last one.
   */
  daysBack?: string | number
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Fills the price history from tcgcsv's daily archive.
 *
 * The ordinary import can only ever add today, so a chart of prices would take
 * a month to become worth drawing. This walks back through the published days
 * instead, and they are real readings - between two consecutive days roughly
 * four prices in ten actually move.
 *
 * Meant to be run once, by hand, after a deploy or a rebuild. The daily import
 * keeps it current afterwards.
 */
export default class BackfillCardPrices extends BaseJob<BackfillCardPricesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  /**
   * A day is a four megabyte download, so a careless range is a slow job and a
   * lot of someone else's bandwidth. A year still fits, in one deliberate run.
   */
  static readonly MAX_DAYS = 400

  /** What "no window given" means: a month back, the span a chart is read over. */
  private static readonly DEFAULT_DAYS = 30

  async perform() {
    const manager = new PriceManager()
    const days = this.resolveDays()

    const targets = await this.inTransaction(() => manager.targets())
    const index = await this.inTransaction(() => manager.buildIndex(targets))
    const recorded = await this.inTransaction(() => manager.recordedDays())

    let points = 0
    let imported = 0
    let skipped = 0
    const failed: { day: string; reason: string }[] = []
    const byDay: BackfillDayResult[] = []

    for (const [position, day] of days.entries()) {
      this.report({
        status: 'running',
        progress: Math.round((position / days.length) * 100),
        message: `prices for ${day} (${position + 1}/${days.length})`,
      })

      // Already covered: the archive for a past day never changes, so there is
      // nothing to gain from fetching it twice.
      if (recorded.has(day)) {
        byDay.push({ day, points: 0, cards: 0, skipped: true })
        skipped += 1
        continue
      }

      try {
        // A day per transaction, so one missing archive does not discard the rest.
        const result = await this.inTransaction(() => manager.importArchivedDay(day, index))
        points += result.points
        imported += 1
        byDay.push(result)
      } catch (error) {
        failed.push({ day, reason: errorMessage(error) })
        console.error(`Failed to backfill ${day}: ${errorMessage(error)}`)
      }
    }

    return {
      days: days.length,
      imported,
      skipped,
      points,
      failedCount: failed.length,
      failed,
      byDay,
    }
  }

  /**
   * Never today: the archive is published in the evening, so today's file does
   * not exist for most of the day and asking for it is a guaranteed failure.
   * The daily import is what covers the current day anyway.
   */
  private resolveDays(): string[] {
    const yesterday = DateTime.now().minus({ days: 1 }).startOf('day')
    const daysBack = this.resolveDaysBack()
    const from =
      this.parse(this.payload.dateFrom) ??
      yesterday.minus({ days: (daysBack ?? BackfillCardPrices.DEFAULT_DAYS) - 1 })
    const to = DateTime.min(this.parse(this.payload.dateTo) ?? yesterday, yesterday)

    const days: string[] = []
    for (
      let day = from;
      day <= to && days.length < BackfillCardPrices.MAX_DAYS;
      day = day.plus({ days: 1 })
    ) {
      days.push(day.toISODate()!)
    }

    // Newest first: an interrupted run then leaves the recent end filled in,
    // which is the end anyone is looking at.
    return days.reverse()
  }

  private resolveDaysBack(): number | null {
    const raw = this.payload.daysBack
    if (raw === undefined || raw === null || `${raw}`.trim() === '') return null

    const days = Number(raw)
    if (!Number.isInteger(days) || days < 1) {
      throw new Error(`daysBack must be a whole number of days, got "${raw}"`)
    }
    return Math.min(days, BackfillCardPrices.MAX_DAYS)
  }

  private parse(value: string | undefined): DateTime | null {
    if (!value) return null
    const parsed = DateTime.fromISO(value).startOf('day')
    return parsed.isValid ? parsed : null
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
