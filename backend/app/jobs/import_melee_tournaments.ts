import BaseJob from '#jobs/base_job'
import FollowPlayerNames from '#jobs/follow_player_names'
import type { JobOptions } from '@adonisjs/queue/types'
import { chromium, type Browser } from 'playwright'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import ScraperManager, {
  type ScrapedTournamentData,
  type ScrapeFailure,
} from '#managers/scraper_manager'
import TournamentManager from '#managers/tournament_manager'
import transactionService from '#services/transaction_service'

type ImportMeleeTournamentsPayload = {
  date?: string
  dateFrom?: string
  dateTo?: string
  daysBack?: string | number
  /**
   * `today` ends the window on the day in progress, for weekend runs that pick up
   * events as they finish. The default is yesterday: melee is filled in late.
   */
  through?: string
  targetMeleeLinks?: string
}

type TournamentSummary = {
  link?: string
  type?: string
  date?: string
  players?: number
  rounds: number
  matches: number
  decklists: number
}

const MAX_RANGE_DAYS = 120

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const fraction = (done: number, total: number) => (total > 0 ? Math.min(done / total, 1) : 1)

const DATES_FROM = 0
const DATES_TO = 3
const PAGES_FROM = 3
const PAGES_TO = 10
const SCRAPE_FROM = 10
// No persist phase after the scrape: each tournament is saved inside it.
const SCRAPE_TO = 100

export default class ImportMeleeTournaments extends BaseJob<ImportMeleeTournamentsPayload> {
  /*
   * Own queue, served one job at a time: each run holds a ~2 GB Chromium, and
   * three at once got the worker OOM-killed. It also kept the browser-free
   * price and catalog imports on `default` waiting behind it.
   */
  static options: JobOptions = {
    queue: 'scraper',
    maxRetries: 1,
  }

  // On the job rather than threaded through the scrape: a checkpoint is written
  // after every tournament and may be the run's last word.
  private saved = 0
  private total = 0
  private readonly failures: ScrapeFailure[] = []
  private readonly imported: TournamentSummary[] = []

  async perform() {
    const { targetMeleeLinks } = this.payload
    const dates = this.resolveDates()
    const browser = await this.launchBrowser()

    try {
      const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        // melee localizes by Accept-Language and parsing expects English
        // (' won ' / 'draw'): on an Italian machine every match was stored as a draw.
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
        try {
          const dayUrls = await scraper.getTournamentsByDate(day)
          for (const url of dayUrls) urlSet.add(url)
        } catch (error) {
          // One unreadable day must not sink a month-long backfill. It is logged
          // as a date, which `retryLinks` skips because it is not a URL.
          this.failures.push({
            link: day.toISODate() ?? day.toString(),
            phase: 'search',
            reason: errorMessage(error),
          })
        }
      }

      // Every day failing means the listing itself changed, not a bad day.
      if (this.failures.length === dates.length && dates.length > 0) {
        throw new Error(
          `No day in this window could be read. First reason: ${this.failures[0].reason}`
        )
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

      this.failures.push(...pages.failed)
      this.total = tournaments.length

      // Saved as each tournament lands: holding a whole window exhausted V8's heap,
      // and a run that dies keeps what it already imported.
      const scraped = await scraper.saveMeleePageContent(
        tournaments,
        ({ done, total, message }) =>
          this.progress(
            lerp(SCRAPE_FROM, SCRAPE_TO, fraction(done, total)),
            `${message} — tournament ${Math.min(Math.ceil(done), total)}/${total}`
          ),
        (data) => this.persistOne(data)
      )

      // Includes events with no rounds published yet: exactly what `retryLinks` should rerun.
      this.failures.push(...scraped.failed)

      // The names never seen are on the site from now: who they are is asked at once.
      if (this.saved > 0) await FollowPlayerNames.dispatch({})

      return this.summary()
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

    const last = this.endsToday()
      ? DateTime.now().startOf('day')
      : DateTime.now().minus({ day: 1 }).startOf('day')

    const daysBack = this.resolveDaysBack()
    if (daysBack !== null) return this.range(last.minus({ days: daysBack - 1 }), last)

    return [date ? DateTime.fromISO(date) : last]
  }

  /**
   * Schedules replay a stored payload, so they need a rolling window rather than
   * fixed dates. Re-importing a day is harmless: `updateOrCreate` on meleeLink.
   */
  private endsToday(): boolean {
    return `${this.payload.through ?? ''}`.trim().toLowerCase() === 'today'
  }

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
    // Rejected, not truncated: a partial import reported as success hides the gap.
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
      // No slowMo: the scrape performs thousands of protocol actions per tournament.
      executablePath: env.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'),
      args: [
        // Docker's 64MB /dev/shm fills up and Chromium falls back on container
        // memory: a 2 GB browser reached 20 GB virtual. This moves it to /tmp.
        '--disable-dev-shm-usage',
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

  /** One transaction per tournament, so a bad event cannot discard those already imported. */
  private async persistOne(data: ScrapedTournamentData) {
    const link = data.tournament.meleeLink ?? 'unknown'
    const trx = await db.transaction()

    try {
      await transactionService.runWithTrx(trx, () => new TournamentManager().import(data))
      await trx.commit()
      this.saved += 1
      this.imported.push({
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
      })
    } catch (error) {
      await trx.rollback()
      this.failures.push({ link, phase: 'persist', reason: errorMessage(error) })
      console.error(`Failed to import ${link}: ${errorMessage(error)}`)
    }

    // If the process dies, the last checkpoint is the only record of the import.
    await this.checkpoint(this.summary())
  }

  private summary() {
    return {
      saved: this.saved,
      tournamentsFound: this.total,
      failedCount: this.failures.length,
      failed: this.failures,
      retryLinks: this.failures
        .filter((f) => f.phase !== 'metadata' && f.link.startsWith('http'))
        .map((f) => f.link)
        .join(','),
      // A summary: full rounds and decklists would put megabytes in job_runs.result.
      tournaments: this.imported,
    }
  }

  private progress(percent: number, message: string) {
    this.report({ status: 'running', progress: Math.round(percent), message })
  }
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t
