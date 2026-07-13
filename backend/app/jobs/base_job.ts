import { Job } from '@adonisjs/queue'
import { DateTime } from 'luxon'
import JobRun from '#models/job_run'

/**
 * Every job's execution is tracked in the job_runs table automatically -
 * status, attempt count, payload, timing and error. Subclasses implement
 * perform() with their business logic and never write this bookkeeping
 * themselves.
 *
 *   export default class SendWelcomeEmail extends BaseJob<Payload> {
 *     async perform() {
 *       // business logic here
 *     }
 *   }
 */
export default abstract class BaseJob<Payload = unknown> extends Job<Payload> {
  async execute(): Promise<void> {
    const existing = await JobRun.findBy('jobId', this.context.jobId)
    const startedAt = existing?.startedAt ?? DateTime.now()

    const run = await JobRun.updateOrCreate(
      { jobId: this.context.jobId },
      {
        jobName: this.context.name,
        queue: this.context.queue,
        status: 'running',
        attempt: this.context.attempt,
        payload: this.payload as Record<string, unknown>,
        error: null,
        startedAt,
        finishedAt: null,
        durationMs: null,
      }
    )

    try {
      await this.perform()

      const finishedAt = DateTime.now()
      run.status = 'completed'
      run.finishedAt = finishedAt
      run.durationMs = Math.round(finishedAt.diff(run.startedAt).toMillis())
      await run.save()
    } catch (error) {
      // Attempt failed but the queue may still retry - final status is
      // only ever set by failed(), once retries are exhausted.
      run.error = error instanceof Error ? error.message : String(error)
      await run.save()
      throw error
    }
  }

  async failed(error: Error): Promise<void> {
    const run = await JobRun.findBy('jobId', this.context.jobId)
    if (!run) return

    const finishedAt = DateTime.now()
    run.status = 'failed'
    run.finishedAt = finishedAt
    run.error = error.message
    run.durationMs = Math.round(finishedAt.diff(run.startedAt).toMillis())
    await run.save()
  }

  abstract perform(): Promise<void>
}
