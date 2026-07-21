import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'
import { JOB_RUN_STATUSES } from '#constants/job_runs'

export const listJobRunsValidator = vine.create({
  ...paginationFields,
  status: vine.enum(JOB_RUN_STATUSES).optional(),
  search: vine.string().trim().optional(),
})

export const createJobRunValidator = vine.create({
  jobId: vine.string().maxLength(255),
  jobName: vine.string().maxLength(255),
  queue: vine.string().maxLength(255),
  status: vine.enum(JOB_RUN_STATUSES),
  attempt: vine.number().min(1),
  startedAt: vine.date(),
})

export const updateJobRunValidator = vine.create({
  status: vine.enum(JOB_RUN_STATUSES).optional(),
  attempt: vine.number().min(1).optional(),
  error: vine.string().nullable().optional(),
  finishedAt: vine.date().nullable().optional(),
  durationMs: vine.number().min(0).nullable().optional(),
})
