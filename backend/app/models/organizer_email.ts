import { OrganizerEmailSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export default class OrganizerEmail extends OrganizerEmailSchema {
  @column({
    prepare: (value: number[] | null) => JSON.stringify(value ?? []),
    consume: (value: number[] | string | null) =>
      typeof value === 'string' ? (JSON.parse(value) as number[]) : (value ?? []),
  })
  declare tournamentIds: number[]
}

export const ORGANIZER_EMAIL_READ_FIELDS = [
  'id',
  'toAddress',
  'locale',
  'subject',
  'body',
  'tournamentIds',
  'sentAt',
] as const
