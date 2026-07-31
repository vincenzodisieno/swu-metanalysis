import { JobRunSchema } from '#database/schema'
import type { JobRunStatus } from '#constants/job_runs'

export default class JobRun extends JobRunSchema {
  declare status: JobRunStatus
  declare payload: Record<string, unknown> | null
  declare result: Record<string, unknown> | null
}

export const JOB_RUN_READ_FIELDS = [
  'id',
  'jobId',
  'jobName',
  'queue',
  'status',
  'attempt',
  'payload',
  'result',
  'error',
  'startedAt',
  'finishedAt',
  'durationMs',
  'createdAt',
  'updatedAt',
] as const
