import { CardPriceSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import type { PriceSource, PriceVariant } from '#constants/prices'

export default class CardPrice extends CardPriceSchema {
  declare source: PriceSource
  declare variant: PriceVariant

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}

export const CARD_PRICE_READ_FIELDS = [
  'id',
  'cardId',
  'source',
  'variant',
  'currency',
  'low',
  'mid',
  'high',
  'market',
  'fetchedAt',
] as const
