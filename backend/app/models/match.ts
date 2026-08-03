import { MatchSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Round from '#models/round'
import Deck from '#models/deck'
import Player from '#models/player'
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

  @belongsTo(() => Player, { foreignKey: 'playerId' })
  declare player: BelongsTo<typeof Player>

  @belongsTo(() => Player, { foreignKey: 'opponentPlayerId' })
  declare opponentPlayer: BelongsTo<typeof Player>
}

export const MATCH_READ_FIELDS = [
  'id',
  'roundId',
  'playerLeader',
  'playerBase',
  'opponentLeader',
  'opponentBase',
  'winner',
  'wins',
  'losses',
  'draws',
  'original',
  'playerDeckId',
  'opponentDeckId',
  'playerId',
  'opponentPlayerId',
  'createdAt',
  'updatedAt',
] as const
