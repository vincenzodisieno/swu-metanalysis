import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import jobEvents from '#services/job_events_service'

/**
 * How long a run may go without a heartbeat before it is called dead.
 *
 * Generous on purpose: the cost of waiting is a toast that lingers, and the
 * cost of being hasty is a live job declared failed while it is still writing
 * to the database. A working job stamps its row every half minute, so silence
 * this long means the process is gone. See BaseJob.beat.
 */
const STALE_MINUTES = 15

const SWEEP_MS = 60_000

/**
 * Closes the runs whose process died without saying so.
 *
 * A job that is killed - the OOM killer, a node rebooting, a deploy - never
 * reaches the branch that records an outcome, so its row stays `running` for
 * ever: the jobs page shows it working and the reader's toast never resolves.
 * Nothing else notices, because the queue has forgotten the job too.
 *
 * This runs in the web process rather than in the worker on purpose. The
 * worker is the thing that dies; asking it to clean up after its own death
 * only works if it is restarted, and a worker scaled to zero never is.
 */
class JobReaperService {
  #timer?: ReturnType<typeof setInterval>

  start() {
    if (this.#timer) return
    void this.sweep()
    this.#timer = setInterval(() => void this.sweep(), SWEEP_MS)
    // Nothing should be kept alive by this alone.
    this.#timer.unref?.()
  }

  async sweep() {
    try {
      const cutoff = DateTime.now().minus({ minutes: STALE_MINUTES })
      const abandoned = await db
        .from('job_runs')
        .where('status', 'running')
        .where('updated_at', '<', cutoff.toSQL())
        .update(
          {
            status: 'failed',
            error: `The job stopped reporting for ${STALE_MINUTES} minutes; its process is gone.`,
            finished_at: DateTime.now().toSQL(),
            updated_at: DateTime.now().toSQL(),
          },
          ['job_id', 'job_name', 'user_id']
        )

      for (const run of abandoned as { job_id: string; job_name: string; user_id: number | null }[])
        await jobEvents.publish({
          jobId: run.job_id,
          jobName: run.job_name,
          userId: run.user_id,
          status: 'failed',
          message: 'The job stopped reporting; its process is gone.',
        })
    } catch (error) {
      console.error(`job reaper failed: ${error instanceof Error ? error.message : error}`)
    }
  }
}

export default new JobReaperService()
