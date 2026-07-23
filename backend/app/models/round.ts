import { RoundSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Tournament from '#models/tournament'
import Match from '#models/match'

export default class Round extends RoundSchema {
  @hasMany(() => Match)
  declare matches: HasMany<typeof Match>

  @belongsTo(() => Tournament)
  declare tournament: BelongsTo<typeof Tournament>
}

export const ROUND_READ_FIELDS = ['id', 'name', 'tournamentId', 'createdAt', 'updatedAt'] as const
