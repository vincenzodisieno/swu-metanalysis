import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import mail from '@adonisjs/mail/services/main'
import type User from '#models/user'
import WeeklyDigest from '#mails/weekly_digest'
import WeeklyDigestManager, { type DigestWeek } from '#managers/weekly_digest_manager'
import transactionService from '#services/transaction_service'
import { apiUrl, siteUrl } from '#services/site_url'
import { isIsoDate, previousWeek, weekStart, type IsoDate } from '#constants/weeks'

type SendWeeklyDigestPayload = {
  /** Any day inside the week to write about. Defaults to the week that just closed. */
  week?: string
}

/** The Monday mail, to whoever asked for it; see WeeklyDigestManager. */
export default class SendWeeklyDigest extends BaseJob<SendWeeklyDigestPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  #manager = new WeeklyDigestManager()

  async perform() {
    const day = this.weekAsked()
    const recipients = await inTransaction(() => this.#manager.recipients(day))
    if (recipients.length === 0) return { week: day, sent: 0, reason: 'nobody to write to' }

    this.report({ status: 'running', progress: 10, message: `reading the week of ${day}` })
    const week = await inTransaction(() => this.#manager.readWeek(day))
    if (!week) return { week: day, sent: 0, reason: 'no tournaments in that week' }

    let sent = 0
    let failed = 0
    for (const user of recipients) {
      if (await this.write(user, week)) sent += 1
      else failed += 1
    }

    // The run is tried again, and only those left without theirs are written to.
    if (failed > 0) throw new Error(`${failed} of ${recipients.length} mails did not leave`)
    return { week: day, sent }
  }

  private async write(user: User, week: DigestWeek): Promise<boolean> {
    const digest = await inTransaction(async () => {
      await this.#manager.markWritten(user, week.week)
      return this.#manager.compose(user, week)
    })

    try {
      const token = encodeURIComponent(this.#manager.unsubscribeToken(user))
      await mail.send(
        new WeeklyDigest(user, digest, {
          unsubscribe: siteUrl(`/unsubscribe/${token}`, user.weeklyMailLocale ?? 'en'),
          oneClick: apiUrl(`/api/v1/weekly-mail/unsubscribe?token=${token}`),
        })
      )
      return true
    } catch (error) {
      logger.error({ err: error, userId: user.id }, 'the weekly mail did not leave')
      await inTransaction(() => this.#manager.markUnwritten(user))
      return false
    }
  }

  private weekAsked(): IsoDate {
    const asked = this.payload.week?.trim()
    if (asked && isIsoDate(asked)) return weekStart(asked)
    return previousWeek(new Date().toISOString().slice(0, 10))
  }
}

/** A job runs outside a request, so nothing has opened one; see transaction_service. */
async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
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
