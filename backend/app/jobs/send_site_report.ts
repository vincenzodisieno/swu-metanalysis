import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import DatabaseBackup from '#models/database_backup'
import ErrorReport from '#models/error_report'
import UsageManager, { type UsageReport } from '#managers/usage_manager'
import transactionService from '#services/transaction_service'
import { announceSiteReport, type MissingBackup } from '#services/discord_service'

const WEEK = 7
const MONDAY = 1

/**
 * The morning's word on how the site is doing, in the admin channel.
 *
 * What broke and nobody has been told yet, and a night without a copy of the database, every
 * day there is something; how many people came, on Mondays. A quiet morning posts nothing, or
 * the message that matters is the one everybody has learnt to skip.
 */
export default class SendSiteReport extends BaseJob {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  async perform() {
    const trx = await db.transaction()
    try {
      const summary = await transactionService.runWithTrx(trx, () => this.send())
      await trx.commit()
      return summary
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  private async send() {
    const manager = new UsageManager()
    const errors = await this.newErrors()
    const missingBackup = await this.missingBackup()
    const usage: UsageReport | null =
      DateTime.now().setZone('Europe/Rome').weekday === MONDAY
        ? await manager.report({ days: WEEK })
        : null

    const posted = await announceSiteReport({ errors, missingBackup, usage })
    // Without a channel they stay unannounced, and arrive the day there is one.
    if (posted) await this.markAnnounced(errors)

    return { errors: errors.length, posted, forgotten: await manager.prune() }
  }

  /** The most frequent first: that is the one to open. */
  private newErrors(): Promise<ErrorReport[]> {
    return ErrorReport.query({ client: transactionService.getTransaction() })
      .whereNull('resolved_at')
      .whereNull('announced_at')
      .orderBy('occurrences', 'desc')
  }

  /** Copies are made before dawn, so in the morning last night's is a few hours old. */
  private async missingBackup(): Promise<MissingBackup | null> {
    const last = await DatabaseBackup.query({ client: transactionService.getTransaction() })
      .orderBy('finished_at', 'desc')
      .first()

    const yesterday = DateTime.now().minus({ hours: 24 })
    if (last && last.finishedAt > yesterday) return null

    return { last: last?.finishedAt ?? null }
  }

  private async markAnnounced(errors: ErrorReport[]) {
    if (errors.length === 0) return
    await ErrorReport.query({ client: transactionService.getTransaction() })
      .whereIn(
        'id',
        errors.map((error) => error.id)
      )
      .update({ announced_at: DateTime.now().toSQL() })
  }
}
