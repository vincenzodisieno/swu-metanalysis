import JobRun from '#models/job_run'
import BaseManager from '#managers/base_manager'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import { equals } from '#managers/filters'
import { createJobRunValidator, updateJobRunValidator } from '#validators/job_run'

export default class JobRunManager extends BaseManager<
  typeof JobRun,
  typeof createJobRunValidator,
  typeof updateJobRunValidator
> {
  protected model = JobRun
  protected createValidator = createJobRunValidator
  protected updateValidator = updateJobRunValidator
  protected filters = [equals<typeof JobRun>('status')]

  protected modifiers: ModifierMap = {
    // Not offered on the list page: it backs the toast layer, which asks for the
    // state of the runs it is tracking after a dropped event stream.
    jobId: { column: 'job_id', operators: ['eq', 'in'] },
    jobName: { column: 'job_name', operators: ['eq', 'in', 'contains'], sortable: true },
    queue: { column: 'queue', operators: ['eq', 'in'], sortable: true },
    status: { column: 'status', operators: ['eq', 'in'], sortable: true },
    attempt: { column: 'attempt', operators: ['eq', 'gte', 'lte'], sortable: true },
    startedAt: {
      column: 'started_at',
      operators: ['gte', 'lte', 'between'],
      sortable: true,
    },
  }

  /** Most recent run first: a job list is read to see what just happened. */
  protected defaultSort: ListSort[] = [{ field: 'startedAt', direction: 'desc' }]
}
