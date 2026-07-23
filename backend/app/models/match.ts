import { MatchSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import type { Winner, DecklistData } from '#constants/matches'
import type { BaseArchetype } from '#constants/star_wars'

export default class Match extends MatchSchema {
  @column()
  declare winner: Winner

  @column()
  declare playerBase: BaseArchetype

  @column()
  declare opponentBase: BaseArchetype

  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare playerDecklistData: DecklistData | null

  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare opponentDecklistData: DecklistData | null

  @belongsTo(() => Round)
  declare round: BelongsTo<typeof Round>
}

export const MATCH_READ_FIELDS = [
  'id',
  'roundId',
  'playerName',
  'playerLeader',
  'playerBase',
  'opponentName',
  'opponentLeader',
  'opponentBase',
  'winner',
  'wins',
  'losses',
  'draws',
  'original',
  'playerDecklistUrl',
  'playerDecklistData',
  'opponentDecklistUrl',
  'opponentDecklistData',
  'createdAt',
  'updatedAt',
] as const
