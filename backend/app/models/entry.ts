import { EntrySchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { DeckState } from '#constants/matches'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import DeckCard from '#models/deck_card'
import Player from '#models/player'
import Tournament from '#models/tournament'

export default class Entry extends EntrySchema {
  /** What the decklist page said about itself; see DECK_STATES. */
  @column()
  declare deckState: DeckState

  @belongsTo(() => Tournament)
  declare tournament: BelongsTo<typeof Tournament>

  @belongsTo(() => Player)
  declare player: BelongsTo<typeof Player>

  @belongsTo(() => Card, { foreignKey: 'leaderCardId' })
  declare leaderCard: BelongsTo<typeof Card>

  @belongsTo(() => Card, { foreignKey: 'baseCardId' })
  declare baseCard: BelongsTo<typeof Card>

  @hasMany(() => DeckCard)
  declare cards: HasMany<typeof DeckCard>
}

export const ENTRY_READ_FIELDS = [
  'id',
  'deckState',
  'tournamentId',
  'playerId',
  'rank',
  'leaderName',
  'baseName',
  'leaderCardId',
  'baseCardId',
  'decklistUrl',
] as const
