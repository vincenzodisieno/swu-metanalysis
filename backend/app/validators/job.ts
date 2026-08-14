import vine from '@vinejs/vine'

export const dispatchJobValidator = vine.create({
  key: vine.string().trim(),
  payload: vine.record(vine.any()).optional(),
})

export const scheduleJobValidator = vine.create({
  key: vine.string().trim(),
  cron: vine.string().trim(),
  timezone: vine.string().trim().optional(),
  /**
   * What tells two schedules of the same job apart, and what a reader sees in
   * the list. Optional: without one an id is derived from the schedule itself,
   * which is enough to keep it from replacing another.
   */
  label: vine.string().trim().maxLength(120).optional(),
  payload: vine.record(vine.any()).optional(),
})
