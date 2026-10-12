import BaseJob from '#jobs/base_job'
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
   * `today` to make the rolling window end on the day in progress.
   *
   * Every other caller wants yesterday: melee is filled in late, and a day is
   * only really complete the morning after. The exception is a run during the
   * weekend itself, which exists precisely to pick up the events that are
   * finishing right now - see A10.4.
   */
  through?: string
  targetMeleeLinks?: string
}

/** One imported tournament, as the run's result lists it. */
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
// Saving now happens inside the scrape, one tournament at a time, so there is
// no separate persist phase left to leave room for.
const SCRAPE_TO = 100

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

  /*
   * The tally, kept on the job rather than threaded through the scrape: what it
   * holds has to survive being read at any moment, because a checkpoint is
   * written after every tournament and may be the last word on the run.
   */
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
        try {
          const dayUrls = await scraper.getTournamentsByDate(day)
          for (const url of dayUrls) urlSet.add(url)
        } catch (error) {
          /*
           * One unreadable day is a day, not the run. A backfill is a month of
           * them in one call, and a timeout on the ninth threw away the other
           * thirty - including everything already found. The day goes in the
           * tally with its reason, where `retryLinks` leaves it alone because
           * it is a date rather than a URL.
           */
          this.failures.push({
            link: day.toISODate() ?? day.toString(),
            phase: 'search',
            reason: errorMessage(error),
          })
        }
      }

      /*
       * Unless none of them could be read, which is not a bad day: it is the
       * listing itself having moved, and the run has nothing to stand on.
       */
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

      /*
       * Written as each one arrives, rather than after the whole window.
       *
       * Holding a window's worth of scraped tournaments - every round, match and
       * decklist of each - is what exhausted V8's heap and aborted the process
       * mid-import, throwing away an hour of scraping that had never been
       * written. Saving each tournament as it lands means the heap stays flat
       * and a run that dies keeps everything it had already imported.
       */
      const scraped = await scraper.saveMeleePageContent(
        tournaments,
        ({ done, total, message }) =>
          this.progress(
            lerp(SCRAPE_FROM, SCRAPE_TO, fraction(done, total)),
            `${message} — tournament ${Math.min(Math.ceil(done), total)}/${total}`
          ),
        (data) => this.persistOne(data)
      )

      /*
       * The scrape's own failures, which were being thrown away.
       *
       * Only the metadata pass's failures were collected, so an event melee had
       * not published rounds for - the ordinary case for a tournament that has
       * just been announced - vanished between "found 5" and "saved 4", with
       * nothing in the result to say which one or why. They also belong in
       * `retryLinks`: that is exactly the list worth running again tomorrow.
       */
      this.failures.push(...scraped.failed)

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
   * The window a schedule needs, because its payload is stored once and replayed:
   * a fixed dateFrom/dateTo would re-import the same days for ever. It has to be
   * a window rather than a single day because melee is filled in late - a late
   * decklist, an organizer uploading the day after - and re-importing a day is
   * free of consequence, `updateOrCreate` on meleeLink rebuilding what it finds.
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

  /**
   * One tournament, in its own transaction, the moment it has been scraped.
   *
   * A transaction each rather than one for the window: a single bad event must
   * not discard the ones already imported, which matters more now that the run
   * may be killed at any point and everything committed so far is what survives.
   */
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

    // Recorded now rather than at the end: this tally is the only account of
    // what was imported if the process does not reach the end.
    await this.checkpoint(this.summary())
  }

  /** What the run has to show for itself, complete or interrupted. */
  private summary() {
    return {
      saved: this.saved,
      /** How many the window held, so a partial run says how far it got. */
      tournamentsFound: this.total,
      failedCount: this.failures.length,
      failed: this.failures,
      retryLinks: this.failures
        .filter((f) => f.phase !== 'metadata' && f.link.startsWith('http'))
        .map((f) => f.link)
        .join(','),
      // A summary, not the scrape itself: a tournament carries every round,
      // match and full decklist, which is megabytes per run in job_runs.result
      // and in the JsonTree that renders it.
      tournaments: this.imported,
    }
  }

  private progress(percent: number, message: string) {
    this.report({ status: 'running', progress: Math.round(percent), message })
  }
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t
