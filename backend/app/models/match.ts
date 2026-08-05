import { MatchSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import Entry from '#models/entry'
import type { Winner } from '#constants/matches'

export default class Match extends MatchSchema {
  @column()
  declare winner: Winner

  @belongsTo(() => Round)
  declare round: BelongsTo<typeof Round>

  @belongsTo(() => Entry, { foreignKey: 'entryId' })
  declare entry: BelongsTo<typeof Entry>

  @belongsTo(() => Entry, { foreignKey: 'opponentEntryId' })
  declare opponentEntry: BelongsTo<typeof Entry>
}

export const MATCH_READ_FIELDS = [
  'id',
  'roundId',
  'entryId',
  'opponentEntryId',
  'winner',
  'wins',
  'losses',
  'draws',
  'original',
] as const
