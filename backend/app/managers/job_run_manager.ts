import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import JobRun from '#models/job_run'
import BaseManager from '#managers/base_manager'
import { applySearch } from '#managers/filters'
import { createJobRunValidator, updateJobRunValidator } from '#validators/job_run'

export default class JobRunManager extends BaseManager<
  typeof JobRun,
  typeof createJobRunValidator,
  typeof updateJobRunValidator
> {
  protected model = JobRun
  protected createValidator = createJobRunValidator
  protected updateValidator = updateJobRunValidator

  protected applyFilters(
    query: ModelQueryBuilderContract<typeof JobRun, JobRun>,
    filters: Record<string, unknown>
  ) {
    if (filters.status) {
      query.where('status', filters.status as string)
    }
    return applySearch(query, filters.search as string | undefined, ['jobName', 'queue'])
  }
}
