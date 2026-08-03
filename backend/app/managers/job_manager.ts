import { Schedule } from '@adonisjs/queue'
import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import { JOB_DEFINITIONS, findJobDefinition, type JobDefinition } from '#jobs/registry'
import JobRun from '#models/job_run'
import jobEvents from '#services/job_events_service'

export default class JobManager {
  definitions() {
    return JOB_DEFINITIONS.map(({ key, label, fields }) => ({ key, label, fields }))
  }

  private require(key: string): JobDefinition {
    const definition = findJobDefinition(key)
    if (!definition) {
      throw new Exception(`Unknown job "${key}"`, { status: 422, code: 'E_UNKNOWN_JOB' })
    }
    return definition
  }

  async dispatch(key: string, payload: Record<string, unknown>, userId?: number | null) {
    const definition = this.require(key)
    const { jobId } = await definition.job.dispatch(payload)

    const queue = (definition.job as { options?: { queue?: string } }).options?.queue ?? 'default'
    await JobRun.updateOrCreate(
      { jobId },
      {
        jobName: definition.label,
        queue,
        status: 'queued',
        userId: userId ?? null,
        payload,
        startedAt: DateTime.now(),
      }
    )

    await jobEvents.publish({ jobId, jobName: definition.label, status: 'queued', userId })
    return { jobId }
  }

  async schedule(
    key: string,
    cron: string,
    timezone: string | undefined,
    payload: Record<string, unknown>
  ) {
    const definition = this.require(key)
    let builder = definition.job.schedule(payload).cron(cron)
    if (timezone) builder = builder.timezone(timezone)
    return builder
  }

  listSchedules() {
    return Schedule.list()
  }

  async deleteSchedule(id: string) {
    const schedule = await Schedule.find(id)
    if (!schedule) return false
    await schedule.delete()
    return true
  }
}
