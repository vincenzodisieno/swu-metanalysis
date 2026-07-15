import vine from '@vinejs/vine'

export const idParamValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
})

export const paginationValidator = vine.create({
  page: vine.number().positive().withoutDecimals().optional(),
  perPage: vine.number().positive().withoutDecimals().max(100).optional(),
})
