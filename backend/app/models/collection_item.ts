import { CollectionItemSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import User from '#models/user'
import Loan from '#models/loan'
import type { CardFinish } from '#constants/collection'
import type { CardLocale } from '#constants/cards'

export default class CollectionItem extends CollectionItemSchema {
  @column()
  declare finish: CardFinish

  @column()
  declare locale: CardLocale

  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @hasMany(() => Loan)
  declare loans: HasMany<typeof Loan>
}

/** What a client may write. The owner comes from the session, never the body. */
export const COLLECTION_ITEM_CREATE_FIELDS = [
  'cardId',
  'locale',
  'finish',
  'quantity',
  'note',
] as const

export const COLLECTION_ITEM_READ_FIELDS = [
  'id',
  'cardId',
  'locale',
  'finish',
  'quantity',
  'note',
  'createdAt',
] as const
