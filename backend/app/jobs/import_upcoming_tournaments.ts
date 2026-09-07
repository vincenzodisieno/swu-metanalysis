import { chromium, type Browser } from 'playwright'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'
import BaseJob from '#jobs/base_job'
import ScraperManager, { UPCOMING_URL } from '#managers/scraper_manager'
import UpcomingManager from '#managers/upcoming_manager'
import transactionService from '#services/transaction_service'
import type { JobOptions } from '@adonisjs/queue/types'

/**
 * The announced calendar, copied from the hub that publishes it.
 *
 * Meant to be scheduled daily: the list changes when organisers add events and
 * when the hub gets round to them, neither of which happens hourly, and the
 * whole listing is one page load.
 *
 * The scrape replaces the window it read rather than merging into it, because a
 * cancelled event leaves the source silently - there is no tombstone to import,
 * only an absence, and a calendar that only ever grows would keep promising
 * events nobody is running.
 */
export default class ImportUpcomingTournaments extends BaseJob {
  /** The scraper queue, for the same reason the melee import is on it: a browser. */
  static options: JobOptions = {
    queue: 'scraper',
    maxRetries: 1,
  }

  async perform() {
    const browser = await this.launchBrowser()

    try {
      const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        locale: 'en-US',
      })
      const scraper = new ScraperManager(await context.newPage())

      this.report({ status: 'running', progress: 10, message: 'reading the announced events' })
      const events = await scraper.getUpcomingEvents()

      this.report({
        status: 'running',
        progress: 70,
        message: `saving ${events.length} announced events`,
      })

      const result = await this.inTransaction(() =>
        new UpcomingManager().replace(events, UPCOMING_URL)
      )

      return { found: events.length, ...result }
    } finally {
      await browser.close()
    }
  }

  private async launchBrowser(): Promise<Browser> {
    return chromium.launch({
      headless: env.get('NODE_ENV') !== 'development',
      executablePath: env.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'),
      // The same two flags the melee import passes, and for the same reasons:
      // a container's 64MB /dev/shm, and no GPU to hand anything to.
      args: ['--disable-dev-shm-usage', '--disable-gpu'],
    })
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
