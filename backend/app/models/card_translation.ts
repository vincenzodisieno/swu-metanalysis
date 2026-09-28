import { CardTranslationSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'

const jsonColumn = {
  prepare: (value: unknown) => JSON.stringify(value ?? []),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : (value ?? [])),
}

export default class CardTranslation extends CardTranslationSchema {
  @column(jsonColumn)
  declare traits: string[]

  @column(jsonColumn)
  declare arenas: string[]

  @column(jsonColumn)
  declare keywords: string[]

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}
