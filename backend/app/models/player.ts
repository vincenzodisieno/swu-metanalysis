import { PlayerSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Match from '#models/match'

export default class Player extends PlayerSchema {
  @hasMany(() => Match, { foreignKey: 'playerId' })
  declare matches: HasMany<typeof Match>
}

export const PLAYER_READ_FIELDS = ['id', 'name', 'createdAt', 'updatedAt'] as const
