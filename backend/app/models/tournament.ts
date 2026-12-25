import { TournamentSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import Entry from '#models/entry'
import Organizer from '#models/organizer'
import type { Format } from '#constants/tournaments'

export default class Tournament extends TournamentSchema {
  @column()
  declare format: Format

  @hasMany(() => Round)
  declare rounds: HasMany<typeof Round>

  @hasMany(() => Entry)
  declare entries: HasMany<typeof Entry>

  @belongsTo(() => Organizer)
  declare organizer: BelongsTo<typeof Organizer>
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
  'finished',
  'cutSize',
  'createdAt',
  'updatedAt',
] as const
