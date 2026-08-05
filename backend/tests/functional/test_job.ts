import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'

type TestJobPayload = {
  message: string
}

/**
 * A job that does nothing, so the job_runs tests have something to dispatch.
 * It lives here rather than in app/jobs because it is not in the registry and
 * is not dispatchable from the UI.
 */
export default class TestJob extends BaseJob<TestJobPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {}
}
