import { ReleaseSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import type { ReleaseNotes } from '#constants/releases'

export default class Release extends ReleaseSchema {
  @column({
    prepare: (value: unknown) => JSON.stringify(value),
    consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare notes: ReleaseNotes
}

export const RELEASE_READ_FIELDS = ['id', 'version', 'releasedOn', 'notes'] as const
