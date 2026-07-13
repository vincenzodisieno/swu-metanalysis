import JobRunManager from '#managers/job_run_manager'
import JobRunTransformer from '#transformers/job_run_transformer'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Read-only: job_runs is a system-managed audit trail (written by
 * BaseJob), never created/updated/deleted through the API.
 */
export default class JobRunsController {
  async index({ serialize }: HttpContext) {
    const manager = new JobRunManager()
    const jobRuns = await manager.list()

    return serialize(JobRunTransformer.transform(jobRuns))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new JobRunManager()
    const jobRun = await manager.get(params.id)

    return serialize(JobRunTransformer.transform(jobRun))
  }
}
