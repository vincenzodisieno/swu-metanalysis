/**
 * Single source of truth for job run statuses - used by the JobRun model,
 * the job runs filter validator, and the frontend status badge/filter UI
 * (via the `$shared` alias). Framework-free: safe to import at runtime
 * from the frontend bundle, not just as types.
 */
export const JOB_RUN_STATUSES = ['running', 'completed', 'failed'] as const

export type JobRunStatus = (typeof JOB_RUN_STATUSES)[number]
