import JobRun from '#models/job_run'
import BaseManager from '#managers/base_manager'
import { equals, search } from '#managers/filters'
import { createJobRunValidator, updateJobRunValidator } from '#validators/job_run'

export default class JobRunManager extends BaseManager<
  typeof JobRun,
  typeof createJobRunValidator,
  typeof updateJobRunValidator
> {
  protected model = JobRun
  protected createValidator = createJobRunValidator
  protected updateValidator = updateJobRunValidator
  protected filters = [equals<typeof JobRun>('status'), search<typeof JobRun>(['jobName', 'queue'])]
}
