import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import Release from '#models/release'
import ReadManager from '#managers/read_manager'
import type { ListSort } from '#constants/list_query'
import type { ModifierMap } from '#managers/modifiers'
import transactionService from '#services/transaction_service'
import { readReleases } from '#services/changelog_service'
import { announceRelease } from '#services/discord_service'

export type ReleaseSyncResult = {
  created: string[]
  updated: string[]
  announced: string[]
}

export default class ReleaseManager extends ReadManager<typeof Release> {
  protected model = Release

  protected modifiers: ModifierMap = {
    version: { column: 'releases.version', operators: ['eq'], sortable: false },
    releasedOn: { column: 'releases.released_on', operators: ['gte', 'lte'], sortable: true },
  }

  /**
   * Newest first, by date and then by id: two versions released on the same day
   * are ordered by the one that was recorded last, which is the one the
   * changelog put on top.
   */
  protected defaultSort: ListSort[] = [
    { field: 'releasedOn', direction: 'desc' },
    { field: 'id', direction: 'desc' },
  ]

  /**
   * Fails rather than answering null on an empty table, so the route has one
   * response shape. A client that gets a 404 here shows no release note, which
   * is the same thing it would do with a null.
   */
  async latest(): Promise<Release> {
    const trx = transactionService.getTransaction()

    return Release.query({ client: trx })
      .orderBy('released_on', 'desc')
      .orderBy('id', 'desc')
      .firstOrFail()
  }

  /**
   * Brings the table in line with the changelog files and posts what is new.
   *
   * Runs on every container start, so everything here has to survive being done
   * again: the text of a version already published is refreshed in place, and
   * the announcement is claimed rather than decided - see below.
   */
  async sync(): Promise<ReleaseSyncResult> {
    const trx = transactionService.getTransaction()
    const result: ReleaseSyncResult = { created: [], updated: [], announced: [] }

    for (const entry of await readReleases()) {
      const existing = await Release.query({ client: trx }).where('version', entry.version).first()

      const release = await Release.updateOrCreate(
        { version: entry.version },
        {
          version: entry.version,
          releasedOn: DateTime.fromISO(entry.releasedOn),
          notes: entry.notes,
        },
        { client: trx }
      )

      if (existing) result.updated.push(entry.version)
      else result.created.push(entry.version)

      /*
       * The announcement is claimed with a conditional update rather than an
       * if-then: the API and both workers boot at the same moment, and an
       * `announcedAt === null` read in three processes is three identical posts
       * in the channel. Knex reports the rows the UPDATE touched, so zero means
       * another process got there first.
       *
       * The row stays claimed whether or not a message went out - when no
       * webhook is configured, and when Discord refused. `announcedAt` records
       * that this version's moment has passed, not that a message exists;
       * otherwise the day the webhook is finally set the whole back catalogue
       * arrives at once, and a channel that is down turns three booting
       * containers into a retry storm. A version worth posting again is one row
       * with its `announced_at` cleared by hand.
       */
      const claimed = await Release.query({ client: trx })
        .where('id', release.id)
        .whereNull('announced_at')
        .update({ announced_at: DateTime.now().toSQL() })

      if (Number(claimed) === 0) continue

      try {
        if (await announceRelease(release)) result.announced.push(entry.version)
      } catch (error) {
        logger.error({ err: error, version: entry.version }, 'failed to announce the release')
      }
    }

    return result
  }
}
