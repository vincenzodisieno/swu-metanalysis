import { PlayerSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Entry from '#models/entry'

export default class Player extends PlayerSchema {
  @hasMany(() => Entry)
  declare entries: HasMany<typeof Entry>
}

export const PLAYER_READ_FIELDS = [
  'id',
  'name',
  'profileImageUrl',
  'createdAt',
  'updatedAt',
] as const
