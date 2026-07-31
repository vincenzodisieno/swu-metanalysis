import vine from '@vinejs/vine'

export const dispatchJobValidator = vine.create({
  key: vine.string().trim(),
  payload: vine.record(vine.any()).optional(),
})

export const scheduleJobValidator = vine.create({
  key: vine.string().trim(),
  cron: vine.string().trim(),
  timezone: vine.string().trim().optional(),
  payload: vine.record(vine.any()).optional(),
})
