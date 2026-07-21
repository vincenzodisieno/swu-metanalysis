import { JobRunSchema } from '#database/schema'
import type { JobRunStatus } from '#constants/job_runs'

export type { JobRunStatus } from '#constants/job_runs'

export default class JobRun extends JobRunSchema {
  declare status: JobRunStatus
  declare payload: Record<string, unknown> | null
}

export const JOB_RUN_READ_FIELDS = [
  'id',
  'jobId',
  'jobName',
  'queue',
  'status',
  'attempt',
  'payload',
  'error',
  'startedAt',
  'finishedAt',
  'durationMs',
  'createdAt',
  'updatedAt',
] as const

export type JobRunRead = Pick<JobRun, (typeof JOB_RUN_READ_FIELDS)[number]>
