import vine from '@vinejs/vine'

/**
 * job_runs is written exclusively by BaseJob's bookkeeping - these
 * validators exist only to satisfy BaseManager's generic contract.
 * JobRunsController never routes create/update; do not wire them.
 */
export const createJobRunValidator = vine.create({
  jobId: vine.string().maxLength(255),
  jobName: vine.string().maxLength(255),
  queue: vine.string().maxLength(255),
  status: vine.enum(['running', 'completed', 'failed'] as const),
  attempt: vine.number().min(1),
  startedAt: vine.date(),
})

export const updateJobRunValidator = vine.create({
  status: vine.enum(['running', 'completed', 'failed'] as const).optional(),
  attempt: vine.number().min(1).optional(),
  error: vine.string().nullable().optional(),
  finishedAt: vine.date().nullable().optional(),
  durationMs: vine.number().min(0).nullable().optional(),
})
