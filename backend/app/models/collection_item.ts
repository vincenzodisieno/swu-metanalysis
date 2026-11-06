import { CollectionItemSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import CardVariant from '#models/card_variant'
import User from '#models/user'
import Loan from '#models/loan'
import type { CardLocale } from '#constants/cards'

export default class CollectionItem extends CollectionItemSchema {
  /** Null when the owner did not say: the app does not guess a copy's language. */
  @column()
  declare locale: CardLocale | null

  /** The printing, which is what is owned; see the migration that introduced it. */
  @belongsTo(() => CardVariant)
  declare cardVariant: BelongsTo<typeof CardVariant>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @hasMany(() => Loan)
  declare loans: HasMany<typeof Loan>
}

/** What a client may write. The owner comes from the session, never the body. */
export const COLLECTION_ITEM_CREATE_FIELDS = [
  'cardVariantId',
  'locale',
  'quantity',
  'note',
] as const

export const COLLECTION_ITEM_READ_FIELDS = [
  'id',
  'cardVariantId',
  'locale',
  'quantity',
  'note',
  'createdAt',
] as const
