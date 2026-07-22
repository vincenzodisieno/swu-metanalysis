export const JOB_RUN_STATUSES = ['running', 'completed', 'failed'] as const

export type JobRunStatus = (typeof JOB_RUN_STATUSES)[number]
