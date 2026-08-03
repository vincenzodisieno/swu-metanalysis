export const JOB_RUN_STATUSES = ['queued', 'running', 'completed', 'failed'] as const

export type JobRunStatus = (typeof JOB_RUN_STATUSES)[number]
