import { DeckSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'
import type { CardData } from '#constants/matches'
import type { BaseArchetype } from '#constants/star_wars'

export default class Deck extends DeckSchema {
  @column()
  declare base: BaseArchetype

  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare mainDeck: CardData[]

  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare sideboard: CardData[]
}

export const DECK_READ_FIELDS = [
  'id',
  'url',
  'leader',
  'base',
  'mainDeck',
  'sideboard',
  'createdAt',
  'updatedAt',
] as const
