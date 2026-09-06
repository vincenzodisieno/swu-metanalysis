import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import WeeklyManager from '#managers/weekly_manager'
import transactionService from '#services/transaction_service'
import { announceWeekly } from '#services/discord_service'
import { isIsoDate, previousWeek, weekStart } from '#constants/weeks'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import type { ListFilter } from '#constants/list_query'

type AnnounceWeeklyPayload = {
  /** Any day inside the week to post. Defaults to the week that just closed. */
  week?: string
  /** Which format the report is about; the meta everyone means is Premier. */
  format?: string
}

/**
 * Monday's post: the weekend that has just finished, in the channel.
 *
 * Scheduled rather than triggered by the import, and deliberately: an import
 * runs several times over a weekend and finishing one is not the same event as
 * "the weekend is over". A schedule set for Monday morning says that once.
 *
 * The week defaults to the one before today's, which is what "last weekend"
 * means on a Monday - and it stays right if the schedule fires on Tuesday
 * because the worker was down.
 */
export default class AnnounceWeeklyReport extends BaseJob<AnnounceWeeklyPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  async perform() {
    const week = this.resolveWeek()
    const format = this.payload.format?.trim() || DEFAULT_FORMAT
    const filters: ListFilter[] = [{ field: 'format', operator: 'eq', value: format }]

    this.report({ status: 'running', progress: 10, message: `building the report for ${week}` })

    const report = await this.inTransaction(() =>
      new WeeklyManager().getWeeklyReport(week, filters)
    )

    /*
     * A week nobody played in is not an error and not a post.
     *
     * The schedule fires every Monday whatever happened, and a channel that
     * receives "0 tournaments, nothing moved" after a quiet week learns to
     * ignore the message that matters.
     */
    if (report.totals.tournaments === 0) {
      return { week, tournaments: 0, posted: false, reason: 'no tournaments in that week' }
    }

    this.report({ status: 'running', progress: 70, message: 'posting to Discord' })

    const posted = await announceWeekly({
      week: report.week.start,
      weekend: report.week.weekend,
      tournaments: report.totals.tournaments,
      entries: report.totals.entries,
      archetypes: report.archetypes.map((deck) => ({
        leader: deck.leader,
        base: deck.base,
        metaPercentage: deck.metaPercentage,
        winPercentage: deck.winPercentage,
        metaDelta: deck.metaDelta,
      })),
      // The biggest event of the week, which winnersIn already sorts to the top.
      winner: report.winners[0]
        ? {
            playerName: report.winners[0].playerName,
            leader: report.winners[0].leader,
            base: report.winners[0].base,
            players: report.winners[0].players,
          }
        : null,
    })

    return {
      week: report.week.start,
      tournaments: report.totals.tournaments,
      entries: report.totals.entries,
      posted,
      ...(posted ? {} : { reason: 'no DISCORD_WEEKLY_WEBHOOK_URL configured' }),
    }
  }

  private resolveWeek(): string {
    const asked = this.payload.week?.trim()
    if (asked && isIsoDate(asked)) return weekStart(asked)

    return previousWeek(new Date().toISOString().slice(0, 10))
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
