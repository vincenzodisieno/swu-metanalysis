import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import env from '#start/env'
import {
  announceJobFailures,
  EMBEDS_PER_MESSAGE,
  type JobFailureAlert,
} from '#services/discord_service'

/**
 * How long a failure stays news.
 *
 * It bounds what the claim alone does not: the backlog the first sweep finds
 * when the webhook is set on months of quiet failures, and how long a post that
 * Discord keeps refusing is retried.
 */
const WINDOW_HOURS = 24

const SWEEP_MS = 60_000

/**
 * Posts every failed run to the admin channel, once.
 *
 * A sweep over `job_runs` rather than a post from `BaseJob.failed`, because a
 * run fails in two places and only one of them is the job: the reaper closes
 * the runs whose process died, and a dead process posts nothing. Reading the
 * outcome from the table catches both, and catches them from the web process,
 * which is the one still standing.
 */
class JobAlertService {
  #timer?: ReturnType<typeof setInterval>

  start() {
    if (this.#timer) return
    // Said once, at boot: without it a missing channel and a quiet day look the
    // same from the logs, which is how the first production test went unexplained.
    if (!env.get('DISCORD_ADMIN_WEBHOOK_URL')) {
      logger.warn('DISCORD_ADMIN_WEBHOOK_URL is not set: failed jobs will not be posted')
    }
    void this.sweep()
    this.#timer = setInterval(() => void this.sweep(), SWEEP_MS)
    this.#timer.unref?.()
  }

  async sweep(): Promise<number> {
    // Without a channel nothing is claimed, so the day one is configured the
    // last WINDOW_HOURS of failures still arrive.
    if (!env.get('DISCORD_ADMIN_WEBHOOK_URL')) return 0

    try {
      /*
       * Claimed before the post, like a release: several web containers sweep
       * the same rows, and `skip locked` hands each run to exactly one of them.
       * Oldest first and one message's worth at a time, so a burst of failures
       * arrives in order over a few sweeps instead of as a refused message.
       */
      const claimed = await db.rawQuery(
        `update job_runs set alerted_at = now()
         where id in (
           select id from job_runs
           where status = 'failed' and alerted_at is null and finished_at > :cutoff
           order by finished_at
           limit :limit
           for update skip locked
         )
         returning id, job_name, queue, attempt, error, payload, started_at, finished_at`,
        {
          cutoff: DateTime.now().minus({ hours: WINDOW_HOURS }).toSQL(),
          limit: EMBEDS_PER_MESSAGE,
        }
      )

      const runs: JobFailureAlert[] = (claimed.rows as Record<string, any>[])
        .map((row) => ({
          id: Number(row.id),
          jobName: String(row.job_name),
          queue: String(row.queue),
          attempt: Number(row.attempt),
          error: row.error ?? null,
          payload: row.payload ?? null,
          startedAt: row.started_at ?? null,
          finishedAt: row.finished_at ?? null,
        }))
        .sort((a, b) => (a.finishedAt?.getTime() ?? 0) - (b.finishedAt?.getTime() ?? 0))

      if (runs.length === 0) return 0

      try {
        await announceJobFailures(runs)
      } catch (error) {
        // Unlike a release, a lost alert is the failure this exists to prevent:
        // hand the runs back and let the next sweep try again.
        await db
          .from('job_runs')
          .whereIn(
            'id',
            runs.map((run) => run.id)
          )
          .update({ alerted_at: null })
        throw error
      }

      return runs.length
    } catch (error) {
      logger.error({ err: error }, 'failed to post failed jobs to Discord')
      return 0
    }
  }
}

export default new JobAlertService()
