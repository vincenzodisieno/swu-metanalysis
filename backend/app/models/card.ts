import { CardSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import CardPrice from '#models/card_price'

const jsonColumn = {
  prepare: (value: unknown) => JSON.stringify(value),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
}

export default class Card extends CardSchema {
  @column(jsonColumn)
  declare aspects: string[]

  @column(jsonColumn)
  declare arenas: string[]

  @column(jsonColumn)
  declare traits: string[]

  @hasMany(() => CardPrice)
  declare prices: HasMany<typeof CardPrice>
}

export const CARD_READ_FIELDS = [
  'id',
  'set',
  'number',
  'name',
  'subtitle',
  'type',
  'aspects',
  'arenas',
  'traits',
  'cost',
  'power',
  'hp',
  'rarity',
  'frontArt',
  'backArt',
] as const
