import { SavedDeckSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import User from '#models/user'
import type { ParsedDeck } from '#constants/decklist'

export default class SavedDeck extends SavedDeckSchema {
  @column({
    prepare: (value: unknown) => JSON.stringify(value),
    consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare cards: ParsedDeck

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Card, { foreignKey: 'leaderCardId' })
  declare leaderCard: BelongsTo<typeof Card>

  @belongsTo(() => Card, { foreignKey: 'baseCardId' })
  declare baseCard: BelongsTo<typeof Card>
}

/** What a client may write: the list is re-read from `source` on every save. */
export const SAVED_DECK_CREATE_FIELDS = ['name', 'source'] as const

export const SAVED_DECK_READ_FIELDS = [
  'id',
  'name',
  'leaderName',
  'baseName',
  'createdAt',
  'updatedAt',
] as const
