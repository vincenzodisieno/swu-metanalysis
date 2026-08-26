import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'
import { MAIL_OUTCOMES } from '#constants/organizer_mail'

export const listOrganizersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  search: vine.string().trim().optional(),
})

export const recordOutcomeValidator = vine.create({
  outcome: vine.enum(MAIL_OUTCOMES),
})
