import { Schedule } from '@adonisjs/queue'
import { Exception } from '@adonisjs/core/exceptions'
import { JOB_DEFINITIONS, findJobDefinition, type JobDefinition } from '#jobs/registry'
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

  async dispatch(key: string, payload: Record<string, unknown>) {
    const definition = this.require(key)
    const { jobId } = await definition.job.dispatch(payload)
    await jobEvents.publish({ jobId, jobName: definition.label, status: 'queued' })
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
