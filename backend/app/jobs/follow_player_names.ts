import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import PlayerNames, {
  countUnread,
  inTransaction,
  joinSameAccounts,
  markCheckFailed,
  markReadFailed,
  nextNewName,
  nextUnread,
  type MeleeNames,
} from '#managers/player_names'
import ScraperManager from '#managers/scraper_manager'

type FollowPlayerNamesPayload = {
  /** "yes" also reads the names of the tournaments imported before this job existed. */
  past?: string
}

/** What melee asks of whoever reads it by machine, in its robots.txt. */
const CRAWL_DELAY_MS = 5_000

/** From half past midnight it ends before anybody is up; the next night takes over. */
const LONGEST_RUN_HOURS = 6

/** This many refusals in a row are melee being down, and not one odd page. */
const FAILURES_TO_GIVE_UP = 5

/**
 * Keeps players one person when they change name; see PlayerNames.
 *
 * It asks melee one thing at a time, and writes down each player and each tournament as it
 * ends: a run cut short, by a deploy or by its own limit, is taken up where it stopped.
 * `default` queue, so that hours of small requests never keep a tournament import waiting.
 */
export default class FollowPlayerNames extends BaseJob<FollowPlayerNamesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  private readonly names = new PlayerNames(this.melee(), () => this.showProgress())
  private readonly startedAt = DateTime.now()
  private readonly tally = { sameAccounts: 0, newNames: 0, tournaments: 0, failed: 0 }
  private failuresInARow = 0

  async perform() {
    if (await this.anotherIsRunning()) return { skipped: 'another run is under way' }

    this.tally.sameAccounts = await inTransaction(joinSameAccounts)

    const until = this.startedAt.plus({ hours: LONGEST_RUN_HOURS })
    while (DateTime.now() < until && this.failuresInARow < FAILURES_TO_GIVE_UP) {
      if (!(await this.doNextThing())) break
      await this.checkpoint(this.summary())
    }

    return { ...this.summary(), unread: await inTransaction(countUnread) }
  }

  /** Apart, so that a test can answer in its place. */
  protected melee(): MeleeNames {
    return new ScraperManager(undefined, CRAWL_DELAY_MS)
  }

  /**
   * A new name before the past, also when it arrives halfway through: it is on the site
   * already. What failed on another night comes after all the rest, names included, or the
   * same five would end every run before it reached anything else.
   */
  private async doNextThing(): Promise<boolean> {
    return (
      (await this.lookUpNewName()) ||
      (await this.readPastTournament()) ||
      (await this.lookUpNewName(this.startedAt)) ||
      (await this.readPastTournament(this.startedAt))
    )
  }

  private async lookUpNewName(failedBefore?: DateTime): Promise<boolean> {
    const player = await inTransaction(() => nextNewName(failedBefore))
    if (!player) return false

    const ended = await this.attempt(() => this.names.check(player))
    if (ended) this.tally.newNames += 1
    else await inTransaction(() => markCheckFailed(player.id))
    return true
  }

  private async readPastTournament(failedBefore?: DateTime): Promise<boolean> {
    if (this.payload?.past?.trim().toLowerCase() !== 'yes') return false
    const tournament = await inTransaction(() => nextUnread(failedBefore))
    if (!tournament) return false

    const ended = await this.attempt(() => this.names.read(tournament))
    if (ended) this.tally.tournaments += 1
    else await inTransaction(() => markReadFailed(tournament.id))
    return true
  }

  /** What melee did not answer is left for another run, and does not stop this one. */
  private async attempt(work: () => Promise<void>): Promise<boolean> {
    try {
      await work()
      this.failuresInARow = 0
      return true
    } catch (error) {
      console.error(`Could not follow the names: ${error instanceof Error ? error.message : error}`)
      this.tally.failed += 1
      this.failuresInARow += 1
      return false
    }
  }

  /** Also what keeps a run from being taken for dead; see BaseJob.beat. */
  private showProgress(): void {
    const { newNames, tournaments, joined } = this.summary()
    this.report({
      status: 'running',
      message: `${newNames} new names, ${tournaments} tournaments, ${joined} joined`,
    })
  }

  private summary() {
    return { joined: this.tally.sameAccounts + this.names.joined, ...this.tally }
  }

  /** Two at once would ask melee twice as often. */
  private async anotherIsRunning(): Promise<boolean> {
    const other = await db
      .from('job_runs')
      .where({ job_name: this.context.name, status: 'running' })
      .whereNot('job_id', this.context.jobId)
      .first()
    return other !== null
  }
}
