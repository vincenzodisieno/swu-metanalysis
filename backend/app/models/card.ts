import { CardSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export default class Card extends CardSchema {
  @column({
    prepare: (value) => JSON.stringify(value),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare aspects: string[]
}

export const CARD_READ_FIELDS = [
  'id',
  'set',
  'number',
  'name',
  'subtitle',
  'type',
  'aspects',
  'frontArt',
  'backArt',
] as const
