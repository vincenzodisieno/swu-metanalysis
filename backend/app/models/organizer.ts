import { OrganizerSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export default class Organizer extends OrganizerSchema {
  /** Whatever they published, in the order the page lists it; see the migration. */
  @column({
    prepare: (value: string[] | null) => JSON.stringify(value ?? []),
    consume: (value: string[] | string | null) =>
      typeof value === 'string' ? (JSON.parse(value) as string[]) : (value ?? []),
  })
  declare links: string[]
}

/**
 * What anyone may see.
 *
 * Deliberately without the address: the page is public because knowing who ran
 * an event is part of reading a result, while a list of every shop's email is a
 * mailing list anyone could harvest in one request. It comes from a separate,
 * permissioned route - see OrganizersController.contact.
 *
 * The links are public because they already are: they are the buttons melee puts
 * on the organizer's own page for people to find them by.
 */
export const ORGANIZER_READ_FIELDS = ['id', 'meleeId', 'name', 'links'] as const

/** Only ever sent to a reader holding ORGANIZERS_CONTACT. */
export const ORGANIZER_CONTACT_FIELDS = [
  'id',
  'meleeId',
  'name',
  'email',
  'links',
  'contactedAt',
] as const
