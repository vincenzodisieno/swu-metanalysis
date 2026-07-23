import { TournamentSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import type { Format, LeaderboardEntry } from '#constants/tournaments'

export default class Tournament extends TournamentSchema {
  @column()
  declare format: Format

  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare leaderboard: LeaderboardEntry[]

  @hasMany(() => Round)
  declare rounds: HasMany<typeof Round>
}

export const TOURNAMENT_READ_FIELDS = [
  'id',
  'type',
  'players',
  'set',
  'date',
  'location',
  'structure',
  'meleeLink',
  'country',
  'format',
  'leaderboard',
  'createdAt',
  'updatedAt',
] as const
