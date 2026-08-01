import { MatchSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import Deck from '#models/deck'
import type { Winner } from '#constants/matches'
import type { BaseArchetype } from '#constants/star_wars'

export default class Match extends MatchSchema {
  @column()
  declare winner: Winner

  @column()
  declare playerBase: BaseArchetype

  @column()
  declare opponentBase: BaseArchetype

  @belongsTo(() => Round)
  declare round: BelongsTo<typeof Round>

  @belongsTo(() => Deck, { foreignKey: 'playerDeckId' })
  declare playerDeck: BelongsTo<typeof Deck>

  @belongsTo(() => Deck, { foreignKey: 'opponentDeckId' })
  declare opponentDeck: BelongsTo<typeof Deck>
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
  'playerDeckId',
  'opponentDeckId',
  'createdAt',
  'updatedAt',
] as const
