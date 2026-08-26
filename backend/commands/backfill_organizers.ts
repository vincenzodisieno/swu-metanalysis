import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Organizer from '#models/organizer'
import transactionService from '#services/transaction_service'
import {
  parseMeleeOrganizer,
  parseMeleeOrganizerId,
  type MeleeOrganizer,
} from '#managers/scraper_manager'

const MELEE_ORIGIN = 'https://melee.gg'

/**
 * melee answers 403 to anything that does not look like a browser. The scraper
 * has known this for a while; this repeats it rather than importing it, because
 * a one-off command should not reach into the scraper's internals.
 */
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'

const TIMEOUT_MS = 30_000

export default class BackfillOrganizers extends BaseCommand {
  static commandName = 'backfill:organizers'
  static description = 'Attach already-imported tournaments to whoever ran them'

  static options: CommandOptions = { startApp: true }

  @flags.number({ description: 'Stop after this many tournaments' })
  declare limit: number

  @flags.number({ description: 'Milliseconds between requests', default: 300 })
  declare pause: number

  @flags.boolean({ description: 'Report what would be read, and write nothing' })
  declare dryRun: boolean

  async run() {
    /*
     * Only the tournaments that have nobody yet.
     *
     * Newly imported events arrive with their organizer already attached, so
     * this is for the archive that predates the column - which means running it
     * twice is cheap rather than a second full pass.
     */
    const query = Tournament.query()
      .whereNull('organizerId')
      .whereLike('meleeLink', '%Tournament/View%')
      .orderBy('date', 'desc')

    if (this.limit) query.limit(this.limit)
    const tournaments = await query

    this.logger.info(`${tournaments.length} tournaments with no organizer`)

    // One organization is many events - a shop runs a qualifier every month - so
    // its page is read once and reused for the rest.
    const seen = new Map<number, Organizer | null>()
    let linked = 0
    let missing = 0
    let failed = 0

    for (const [index, tournament] of tournaments.entries()) {
      if (index > 0) await sleep(this.pause)

      let meleeId: number | undefined
      try {
        meleeId = parseMeleeOrganizerId(await get(tournament.meleeLink))
      } catch (error) {
        this.logger.error(`${tournament.meleeLink}: ${message(error)}`)
        failed += 1
        continue
      }

      if (!meleeId) {
        missing += 1
        continue
      }

      let organizer = seen.get(meleeId)
      if (organizer === undefined) {
        organizer = await this.readOrganizer(meleeId)
        seen.set(meleeId, organizer)
        if (organizer) await sleep(this.pause)
      }
      if (!organizer) {
        failed += 1
        continue
      }

      if (!this.dryRun) {
        tournament.organizerId = organizer.id
        await tournament.save()
      }
      linked += 1

      if (linked % 25 === 0) this.logger.info(`  ${linked} linked, ${seen.size} organizers`)
    }

    this.logger.success(
      `${linked} linked to ${seen.size} organizers; ${missing} named none; ${failed} failed`
    )
    if (this.dryRun) this.logger.warning('dry run: nothing was written')
  }

  /**
   * Reads one organization and stores it.
   *
   * Wrapped in a transaction of its own: this runs outside a request, where
   * nothing has opened one, and a failure halfway through a long backfill should
   * keep what it already linked rather than rolling the lot back.
   */
  private async readOrganizer(meleeId: number): Promise<Organizer | null> {
    let scraped: MeleeOrganizer
    try {
      scraped = parseMeleeOrganizer(
        await get(`${MELEE_ORIGIN}/Hub/Organization/${meleeId}`),
        meleeId
      )
    } catch (error) {
      this.logger.error(`organization ${meleeId}: ${message(error)}`)
      return null
    }

    if (this.dryRun) {
      this.logger.info(`  would store ${scraped.name} <${scraped.email ?? 'no address'}>`)
      return (await Organizer.findBy('meleeId', meleeId)) ?? null
    }

    const trx = await db.transaction()
    return transactionService.runWithTrx(trx, async () => {
      const organizer = await Organizer.updateOrCreate(
        { meleeId },
        {
          meleeId,
          name: scraped.name,
          email: scraped.email ?? null,
          links: scraped.links,
          contactedAt: DateTime.now(),
        },
        { client: trx }
      )
      await trx.commit()
      return organizer
    })
  }
}

async function get(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, 'accept-language': 'en-US' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
