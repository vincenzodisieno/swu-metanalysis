import vine from '@vinejs/vine'

/**
 * Validates a route/manager "id" param - used by BaseManager for every
 * get/update/delete so a garbage id (non-numeric, negative, decimal)
 * fails as a clean validation error instead of an unhandled DB error.
 */
export const idParamValidator = vine.create({
  id: vine.number().positive().withoutDecimals(),
})
