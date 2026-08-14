import { Job } from '@adonisjs/queue'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import JobRun from '#models/job_run'
import jobEvents from '#services/job_events_service'

/**
 * How often a running job touches its row.
 *
 * Progress is reported many times a second while a scrape walks a tournament,
 * and every one of those would be a write. The row only has to prove the job is
 * alive, so a stamp every half minute is enough for the reaper to tell a job
 * that is working from one whose process is gone. See JOB_RUN_STALE_MINUTES.
 */
const HEARTBEAT_MS = 30_000

export default abstract class BaseJob<
  Payload extends Record<string, unknown> = Record<string, unknown>,
> extends Job<Payload> {
  #userId: number | null = null
  #beatAt = 0

  protected report(event: { status?: string; progress?: number; message?: string }) {
    void jobEvents.publish({
      jobId: this.context.jobId,
      jobName: this.context.name,
      userId: this.#userId,
      ...event,
    })
    void this.beat()
  }

  /**
   * What the job has to show for itself so far, written as it goes.
   *
   * `execute()` only records a result when `perform()` returns, so a job that
   * is killed - and a long import is the one most likely to be - leaves nothing
   * behind but the row saying it was running, even though the work it had
   * already committed is in the database. This keeps the tally where the run
   * page reads it, so a failure says what it managed to import before dying.
   *
   * Outside any transaction the job holds, for the same reason as the
   * heartbeat: a rollback would take the record of the loss with it.
   */
  protected async checkpoint(result: Record<string, unknown>) {
    try {
      await db
        .from('job_runs')
        .where('job_id', this.context.jobId)
        .update({ result: JSON.stringify(result), updated_at: DateTime.now().toSQL() })
      this.#beatAt = Date.now()
    } catch (error) {
      console.error(`job checkpoint failed: ${error instanceof Error ? error.message : error}`)
    }
  }

  /**
   * Proof of life, written outside any transaction the job may hold.
   *
   * A job that dies takes its transaction with it, so a heartbeat inside one
   * would be rolled back with everything else - and the row would look as
   * abandoned as the run it was meant to vouch for.
   */
  async beat() {
    const now = Date.now()
    if (now - this.#beatAt < HEARTBEAT_MS) return
    this.#beatAt = now

    try {
      await db
        .from('job_runs')
        .where('job_id', this.context.jobId)
        .update({ updated_at: DateTime.now().toSQL() })
    } catch (error) {
      // Losing a heartbeat is not worth failing a job over: the worst it costs
      // is the reaper calling a live job dead, and the next beat undoes that.
      console.error(`job heartbeat failed: ${error instanceof Error ? error.message : error}`)
    }
  }

  async execute(): Promise<void> {
    const existing = await JobRun.findBy('jobId', this.context.jobId)
    const startedAt = existing && existing.status !== 'queued' ? existing.startedAt : DateTime.now()
    this.#userId = existing?.userId ?? null

    const run = await JobRun.updateOrCreate(
      { jobId: this.context.jobId },
      {
        jobName: this.context.name,
        queue: this.context.queue,
        status: 'running',
        attempt: this.context.attempt,
        payload: this.payload,
        error: null,
        startedAt,
        finishedAt: null,
        durationMs: null,
      }
    )
    this.report({ status: 'running', progress: 0 })

    try {
      const result = await this.perform()

      const finishedAt = DateTime.now()
      run.status = 'completed'
      run.finishedAt = finishedAt
      run.durationMs = Math.round(finishedAt.diff(run.startedAt).toMillis())
      run.result = (result ?? null) as Record<string, unknown> | null
      await run.save()
      this.report({ status: 'completed', progress: 100 })
    } catch (error) {
      run.error = error instanceof Error ? error.message : String(error)
      await run.save()
      this.report({ status: 'failed', message: run.error })
      throw error
    }
  }

  async failed(error: Error): Promise<void> {
    const run = await JobRun.findBy('jobId', this.context.jobId)
    if (!run) return
    this.#userId = run.userId ?? null

    const finishedAt = DateTime.now()
    run.status = 'failed'
    run.finishedAt = finishedAt
    // The queue calls this after the last retry with its own generic
    // "reached the maximum number of retry attempts" error. Keep whatever
    // execute() recorded — that is the message that says what actually broke.
    run.error = run.error ?? error.message
    run.durationMs = Math.round(finishedAt.diff(run.startedAt).toMillis())
    await run.save()
    this.report({ status: 'failed', message: run.error })
  }

  abstract perform(): Promise<unknown>
}
