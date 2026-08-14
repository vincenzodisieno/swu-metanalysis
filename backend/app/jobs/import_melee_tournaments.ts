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
  daysBack?: string | number
  targetMeleeLinks?: string
}

const MAX_RANGE_DAYS = 120

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const fraction = (done: number, total: number) => (total > 0 ? Math.min(done / total, 1) : 1)

const DATES_FROM = 0
const DATES_TO = 3
const PAGES_FROM = 3
const PAGES_TO = 10
const SCRAPE_FROM = 10
const SCRAPE_TO = 90
const PERSIST_FROM = 90
const PERSIST_TO = 100

export default class ImportMeleeTournaments extends BaseJob<ImportMeleeTournamentsPayload> {
  /*
   * Its own queue, because this is the only job that runs a browser.
   *
   * A run holds a Chromium around two gigabytes resident, and the worker that
   * serves this queue takes one job at a time - three of these started together
   * is what filled a four-gigabyte machine and had the kernel kill the worker
   * mid-import. On `default` it also sat in front of the price and catalog
   * imports, which need no browser and finish in minutes.
   */
  static options: JobOptions = {
    queue: 'scraper',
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
          lerp(DATES_FROM, DATES_TO, fraction(index, dates.length)),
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
      return this.range(from, to)
    }

    const daysBack = this.resolveDaysBack()
    if (daysBack !== null) {
      const yesterday = DateTime.now().minus({ day: 1 }).startOf('day')
      return this.range(yesterday.minus({ days: daysBack - 1 }), yesterday)
    }

    return [date ? DateTime.fromISO(date) : DateTime.now().minus({ day: 1 })]
  }

  /**
   * The window a schedule needs, because its payload is stored once and replayed:
   * a fixed dateFrom/dateTo would re-import the same days for ever. It has to be
   * a window rather than a single day because melee is filled in late - a late
   * decklist, an organizer uploading the day after - and re-importing a day is
   * free of consequence, `updateOrCreate` on meleeLink rebuilding what it finds.
   */
  private resolveDaysBack(): number | null {
    const raw = this.payload.daysBack
    if (raw === undefined || raw === null || `${raw}`.trim() === '') return null

    const days = Number(raw)
    if (!Number.isInteger(days) || days < 1) {
      throw new Error(`daysBack must be a whole number of days, got "${raw}"`)
    }
    if (days > MAX_RANGE_DAYS) {
      throw new Error(`daysBack is ${days} days; the maximum is ${MAX_RANGE_DAYS}`)
    }
    return days
  }

  private range(from: DateTime, to: DateTime): DateTime[] {
    // Rejected rather than truncated: silently importing the first 120 days of
    // a 150-day request and reporting success hides the missing month.
    const span = to.diff(from, 'days').days + 1
    if (span > MAX_RANGE_DAYS) {
      throw new Error(`Date range spans ${span} days; the maximum is ${MAX_RANGE_DAYS}`)
    }

    const days: DateTime[] = []
    for (let d = from; d <= to; d = d.plus({ day: 1 })) {
      days.push(d)
    }
    return days
  }

  private async launchBrowser(): Promise<Browser> {
    const headless = env.get('NODE_ENV') !== 'development'
    return chromium.launch({
      headless,
      // No slowMo: it delays every protocol action, and the scrape performs
      // thousands of them per tournament. A headed run is still perfectly
      // watchable without it.
      executablePath: env.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'),
      args: [
        /*
         * Docker gives a container 64MB of /dev/shm, and Chromium keeps its
         * renderer's shared buffers there. Left to find it full it falls back on
         * anonymous memory, which is charged to the container and counts toward
         * the limit that is meant to protect the machine - the fallback path is
         * how a browser that should hold two gigabytes reaches twenty of
         * virtual memory. Writing to /tmp instead is the documented answer.
         */
        '--disable-dev-shm-usage',
        // Nothing here draws: on a server there is no GPU to hand it to, and
        // the process that would talk to one is pure overhead.
        '--disable-gpu',
      ],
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
        console.error(`Failed to import ${link}: ${errorMessage(error)}`)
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
      // A summary, not the scrape itself: allTournamentData carries every round,
      // match and full decklist, which is megabytes per run in job_runs.result
      // and in the JsonTree that renders it.
      tournaments: scraped.allTournamentData.map((data) => ({
        link: data.tournament.meleeLink,
        type: data.tournament.type,
        date: data.tournament.date,
        players: data.tournament.players,
        rounds: data.rounds.length,
        matches: data.rounds.reduce((sum, round) => sum + round.matches.length, 0),
        decklists: new Set(
          data.rounds
            .flatMap((round) => round.matches.flatMap((match) => [match.player1, match.player2]))
            .map((player) => player.decklistUrl)
            .filter(Boolean)
        ).size,
      })),
    }
  }

  private progress(percent: number, message: string) {
    this.report({ status: 'running', progress: Math.round(percent), message })
  }
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t
