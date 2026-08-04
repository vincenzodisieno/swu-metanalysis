import { CardSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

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
