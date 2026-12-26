import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import ScraperManager, { type TournamentData } from '#managers/scraper_manager'
import TournamentManager from '#managers/tournament_manager'
import transactionService from '#services/transaction_service'
import { DEFAULT_FORMAT, FORMATS, type Format } from '#constants/tournaments'
import Tournament from '#models/tournament'

type TrackMeleeTournamentPayload = {
  /** The event's own melee.gg address: /Tournament/View/<id>. */
  link?: string
  /** The day it is held, which melee's own page does not state in a form worth parsing. */
  date?: string
  type?: string
  set?: string
  country?: string
  location?: string
  format?: string
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** What a tracked event is called when nobody says otherwise. */
const DEFAULT_TYPE = 'Tournament'

const MELEE_LINK = /^https:\/\/melee\.gg\/Tournament\/View\/\d+/i

/**
 * One event, followed by its melee link, as often as somebody schedules it.
 *
 * The ordinary import works the other way round: it reads competitivehub's
 * calendar for a day, and takes whatever events are listed there. That is right
 * for an archive and useless for an event happening right now - a tournament is
 * listed there once somebody publishes it, which is often after it has finished,
 * and never for the ones that are not published at all.
 *
 * So this takes the link and nothing else. Everything melee answers - rounds,
 * standings, pairings, decklists, the organizer, the format - is read from
 * melee; the handful of facts that only the calendar carries are payload fields
 * with sensible defaults. `updateOrCreate` on the link means running it again is
 * how it stays current: the same event is rewritten, rounds and all, so a
 * schedule every few minutes follows a tournament through its day and is deleted
 * when it is over.
 *
 * No browser: nothing in the melee half of the scraper drives a page, so this
 * runs on the ordinary queue and costs a few HTTP requests. See ScraperManager.
 */
export default class TrackMeleeTournament extends BaseJob<TrackMeleeTournamentPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const link = (this.payload.link ?? '').trim()
    if (!MELEE_LINK.test(link)) {
      throw new Error(`Not a melee tournament link: ${link || '(empty)'}`)
    }

    const date = (this.payload.date ?? '').trim() || this.today()
    const tournament: TournamentData = {
      meleeLink: link,
      date,
      type: (this.payload.type ?? '').trim() || DEFAULT_TYPE,
      set: (this.payload.set ?? '').trim() || (await this.currentSet()),
      country: (this.payload.country ?? '').trim() || undefined,
      location: (this.payload.location ?? '').trim() || undefined,
      // melee states the format on its own page and wins over this; see
      // saveMeleePageContent.
      format: this.format(),
    }

    this.progress(5, `reading ${link}`)

    const scraper = new ScraperManager()
    let saved: Awaited<ReturnType<TrackMeleeTournament['persist']>> | null = null

    const result = await scraper.saveMeleePageContent(
      [tournament],
      ({ message }) => this.progress(40, message),
      async (data) => {
        saved = await this.persist(data)
      }
    )

    if (!saved) {
      const reason = result.failed[0]?.reason ?? 'melee answered nothing for this link'
      throw new Error(`Could not read ${link}: ${reason}`)
    }

    this.progress(100, 'done')

    return saved
  }

  /**
   * The set the event is most likely played in: the one the latest events were.
   *
   * It matters more than it looks. Every meta page is read inside one set, so a
   * tournament filed with an empty one is in the archive and in none of the
   * numbers. The catalog cannot say which set is out: it holds a new one weeks
   * before its release, card by card as they are revealed. The payload overrides
   * it for the odd event that is not, and the first events of a new set are put
   * right by the listing's own word at the next import.
   */
  private async currentSet(): Promise<string | undefined> {
    const latest = await Tournament.query()
      .whereNotNull('set')
      .whereRaw(
        `date > (select max(date) from tournaments where set is not null) - interval '7 days'`
      )
      .groupBy('set')
      .orderByRaw('count(*) desc')
      .select('set')
      .first()

    return latest?.set ?? undefined
  }

  private progress(percent: number, message: string) {
    this.report({ status: 'running', progress: Math.round(percent), message })
  }

  /**
   * The day, in the archive's own timezone rather than the machine's.
   *
   * A tracked event is nearly always today's, and a container running in UTC
   * would file a Saturday evening in Rome as Sunday.
   */
  private today(): string {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' })
  }

  private format(): Format {
    const wanted = (this.payload.format ?? '').trim()
    return (FORMATS as readonly string[]).includes(wanted) ? (wanted as Format) : DEFAULT_FORMAT
  }

  /**
   * One tournament, in one transaction, exactly as the window import writes it.
   *
   * The player count comes from the standings rather than from a payload field:
   * on a live event it changes between runs, and the only honest source for "how
   * many are in this" is how many melee is ranking.
   */
  private async persist(data: Parameters<TournamentManager['import']>[0]) {
    data.tournament.players = data.leaderboard.length || data.tournament.players || 0

    const trx = await db.transaction()
    try {
      await transactionService.runWithTrx(trx, () => new TournamentManager().import(data))
      await trx.commit()
    } catch (error) {
      await trx.rollback()
      throw new Error(`Could not save ${data.tournament.meleeLink}: ${errorMessage(error)}`)
    }

    return {
      link: data.tournament.meleeLink,
      date: data.tournament.date,
      format: data.tournament.format,
      players: data.tournament.players,
      rounds: data.rounds.length,
      matches: data.rounds.reduce((sum, round) => sum + round.matches.length, 0),
      decklists: new Set(data.leaderboard.map((entry) => entry.decklistUrl).filter(Boolean)).size,
    }
  }
}
