import { DeckCardSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import Entry from '#models/entry'
import type { DeckZone } from '#constants/matches'

export default class DeckCard extends DeckCardSchema {
  @column()
  declare zone: DeckZone

  @belongsTo(() => Entry)
  declare entry: BelongsTo<typeof Entry>

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}

export const DECK_CARD_READ_FIELDS = [
  'id',
  'entryId',
  'cardId',
  'name',
  'quantity',
  'zone',
] as const
