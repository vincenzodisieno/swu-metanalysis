import { JobRunSchema } from '#database/schema'

export type JobRunStatus = 'running' | 'completed' | 'failed'

export default class JobRun extends JobRunSchema {
  declare status: JobRunStatus
  declare payload: Record<string, unknown> | null
}

/**
 * Fields exposed to clients. Single source of truth for JobRunRead below
 * and for JobRunTransformer#toObject - never hardcode this key list
 * elsewhere.
 */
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
