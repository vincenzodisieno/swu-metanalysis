import { Job } from '@adonisjs/queue'
import { DateTime } from 'luxon'
import JobRun from '#models/job_run'
import jobEvents from '#services/job_events_service'

export default abstract class BaseJob<
  Payload extends Record<string, unknown> = Record<string, unknown>,
> extends Job<Payload> {
  protected report(event: { status?: string; progress?: number; message?: string }) {
    void jobEvents.publish({ jobId: this.context.jobId, jobName: this.context.name, ...event })
  }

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

    const finishedAt = DateTime.now()
    run.status = 'failed'
    run.finishedAt = finishedAt
    run.error = error.message
    run.durationMs = Math.round(finishedAt.diff(run.startedAt).toMillis())
    await run.save()
    this.report({ status: 'failed', message: error.message })
  }

  abstract perform(): Promise<unknown>
}
