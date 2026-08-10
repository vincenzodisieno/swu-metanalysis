import { CardPricePointSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import type { PriceSource, PriceVariant } from '#constants/prices'

export default class CardPricePoint extends CardPricePointSchema {
  declare source: PriceSource
  declare variant: PriceVariant

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}
