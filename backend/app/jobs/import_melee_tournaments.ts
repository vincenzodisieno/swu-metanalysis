import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import { chromium, type Browser } from 'playwright'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import ScraperManager, { type ScrapeResult, type ScrapeFailure } from '#managers/scraper_manager'
import TournamentManager from '#managers/tournament_manager'
import transactionService from '#services/transaction_service'

type ImportMeleeTournamentsPayload = {
  date?: string
  dateFrom?: string
  dateTo?: string
  targetMeleeLinks?: string
}

const MAX_RANGE_DAYS = 90

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const fraction = (done: number, total: number) => (total > 0 ? Math.min(done / total, 1) : 1)

const PAGES_FROM = 3
const PAGES_TO = 10
const SCRAPE_FROM = 10
const SCRAPE_TO = 90
const PERSIST_FROM = 90
const PERSIST_TO = 100

export default class ImportMeleeTournaments extends BaseJob<ImportMeleeTournamentsPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const { targetMeleeLinks } = this.payload
    const dates = this.resolveDates()
    const browser = await this.launchBrowser()

    try {
      const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        // melee.gg localizes by Accept-Language, and without this the context
        // inherits the OS locale. Everything downstream assumes English: the
        // result strings are matched against ' won ' / 'draw', and
        // BASE_ARCHETYPE_MAP is keyed by English base names. On an Italian
        // machine melee returns "Marcelo109 vinto 2-0-0", nothing matches, and
        // every match is silently stored as a 0-0-0 draw.
        locale: 'en-US',
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      })
      const scraper = new ScraperManager(await context.newPage())

      const urlSet = new Set<string>()
      for (const [index, day] of dates.entries()) {
        this.progress(
          lerp(PAGES_FROM, PAGES_FROM + 1, fraction(index, dates.length)),
          `finding tournaments — ${day.toISODate()} (${index + 1}/${dates.length})`
        )
        const dayUrls = await scraper.getTournamentsByDate(day)
        for (const url of dayUrls) urlSet.add(url)
      }
      const urls = [...urlSet]

      const pages = await scraper.scrapeTournamentPages(urls, (done, total) =>
        this.progress(lerp(PAGES_FROM, PAGES_TO, fraction(done, total)), `pages ${done}/${total}`)
      )
      let tournaments = pages.tournaments
      const filter = this.parseFilter(targetMeleeLinks)
      if (filter.length > 0) {
        tournaments = tournaments.filter((t) => t.meleeLink && filter.includes(t.meleeLink))
      }

      const scraped = await scraper.saveMeleePageContent(tournaments, ({ done, total, message }) =>
        this.progress(
          lerp(SCRAPE_FROM, SCRAPE_TO, fraction(done, total)),
          `${message} — tournament ${Math.min(Math.ceil(done), total)}/${total}`
        )
      )

      return await this.persist(scraped, pages.failed)
    } finally {
      await browser.close()
    }
  }

  private resolveDates(): DateTime[] {
    const { date, dateFrom, dateTo } = this.payload

    if (dateFrom || dateTo) {
      const start = DateTime.fromISO(dateFrom ?? dateTo!).startOf('day')
      const end = DateTime.fromISO(dateTo ?? dateFrom!).startOf('day')
      const [from, to] = start <= end ? [start, end] : [end, start]

      const days: DateTime[] = []
      for (let d = from; d <= to && days.length < MAX_RANGE_DAYS; d = d.plus({ day: 1 })) {
        days.push(d)
      }
      return days
    }

    return [date ? DateTime.fromISO(date) : DateTime.now().minus({ day: 1 })]
  }

  private async launchBrowser(): Promise<Browser> {
    const headless = env.get('NODE_ENV') !== 'development'
    return chromium.launch({
      headless,
      // No slowMo: it delays every protocol action, and the scrape performs
      // thousands of them per tournament. A headed run is still perfectly
      // watchable without it.
      executablePath: env.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'),
    })
  }

  private parseFilter(targetMeleeLinks?: string): string[] {
    if (!targetMeleeLinks || targetMeleeLinks.trim() === '') return []
    return targetMeleeLinks
      .split(',')
      .map((url) => url.trim())
      .filter((url) => url.length > 0)
  }

  private async persist(scraped: ScrapeResult, priorFailed: ScrapeFailure[]) {
    const manager = new TournamentManager()
    const failed: ScrapeFailure[] = [...priorFailed, ...scraped.failed]
    const total = scraped.allTournamentData.length
    let saved = 0

    for (const [index, data] of scraped.allTournamentData.entries()) {
      const link = data.tournament.meleeLink ?? 'unknown'
      const trx = await db.transaction()
      try {
        await transactionService.runWithTrx(trx, () => manager.import(data))
        await trx.commit()
        saved++
      } catch (error) {
        await trx.rollback()
        failed.push({ link, phase: 'persist', reason: errorMessage(error) })
        console.error(`❌ Failed to import ${link}: ${errorMessage(error)}`)
      }
      this.progress(
        lerp(PERSIST_FROM, PERSIST_TO, fraction(index + 1, total)),
        `saving ${index + 1}/${total} tournaments`
      )
    }

    return {
      saved,
      failedCount: failed.length,
      failed,
      retryLinks: failed
        .filter((f) => f.phase !== 'metadata' && f.link.startsWith('http'))
        .map((f) => f.link)
        .join(','),
      tournaments: scraped.allTournamentData,
    }
  }

  private progress(percent: number, message: string) {
    this.report({ status: 'running', progress: Math.round(percent), message })
  }
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t
