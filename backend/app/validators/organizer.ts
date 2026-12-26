import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { MAIL_OUTCOMES } from '#constants/organizer_mail'

export const listOrganizersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  search: vine.string().trim().optional(),
})

/** An expansion's code, or `all`; the newest one they ran when nobody says. */
export const organizerSeasonValidator = vine.create({
  set: vine.string().trim().maxLength(12).optional(),
})

export const recordOutcomeValidator = vine.create({
  outcome: vine.enum(MAIL_OUTCOMES),
})

/**
 * What is actually sent, when somebody edited it.
 *
 * Both optional: an unedited draft sends what the server built, and a message
 * the reader reworded sends their words. The log stores whichever went out, so
 * the record is of the message and not of the template.
 */
export const sendOrganizerMailValidator = vine.create({
  subject: vine.string().trim().minLength(3).maxLength(255).optional(),
  body: vine.string().trim().minLength(20).maxLength(20000).optional(),
})
