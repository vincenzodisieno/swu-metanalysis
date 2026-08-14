import type { Schedule } from '@adonisjs/queue'
import { DateTime } from 'luxon'
import JobManager from '#managers/job_manager'
import JobRun from '#models/job_run'
import { dispatchJobValidator, scheduleJobValidator } from '#validators/job'
import userService from '#services/user_service'
import type { HttpContext } from '@adonisjs/core/http'

function serializeSchedule(schedule: Schedule) {
  return {
    id: schedule.id,
    name: schedule.name,
    cronExpression: schedule.cronExpression,
    everyMs: schedule.everyMs,
    timezone: schedule.timezone,
    status: schedule.status,
    runCount: schedule.runCount,
    nextRunAt: schedule.nextRunAt,
    lastRunAt: schedule.lastRunAt,
    createdAt: schedule.createdAt,
    payload: schedule.payload,
  }
}

export default class JobsController {
  async definitions({}: HttpContext) {
    return { data: new JobManager().definitions() }
  }

  async dispatch({ request }: HttpContext) {
    const { key, payload } = await request.validateUsing(dispatchJobValidator)

    return new JobManager().dispatch(key, payload ?? {}, userService.getUserId())
  }

  async active({}: HttpContext) {
    const runs = await JobRun.query()
      .where('userId', userService.getUserId())
      .whereIn('status', ['queued', 'running'])
      .whereNull('dismissedAt')
      .orderBy('startedAt', 'desc')

    return {
      data: runs.map((run) => ({
        jobId: run.jobId,
        jobName: run.jobName,
        status: run.status,
      })),
    }
  }

  async dismiss({ params }: HttpContext) {
    await JobRun.query()
      .where('jobId', params.jobId)
      .where('userId', userService.getUserId())
      .update({ dismissedAt: DateTime.now() })

    return { message: 'Dismissed' }
  }

  async indexSchedules({}: HttpContext) {
    const schedules = await new JobManager().listSchedules()

    return { data: schedules.map(serializeSchedule) }
  }

  async storeSchedule({ request }: HttpContext) {
    const { key, cron, timezone, label, payload } =
      await request.validateUsing(scheduleJobValidator)
    const manager = new JobManager()
    await manager.schedule(key, cron, timezone, payload ?? {}, label)
    const schedules = await manager.listSchedules()

    return { data: schedules.map(serializeSchedule) }
  }

  async destroySchedule({ params }: HttpContext) {
    await new JobManager().deleteSchedule(params.id)

    return { message: 'Schedule deleted successfully' }
  }
}
