import { WishlistItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import User from '#models/user'

export default class WishlistItem extends WishlistItemSchema {
  /** The row the wish is drawn with; the wish itself is `cardKey`. */
  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>

  /** The one printing wanted, when the wish names one; null is any version. */
  @belongsTo(() => CardVariant)
  declare cardVariant: BelongsTo<typeof CardVariant>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}

/** What a client may write. The owner comes from the session, never the body. */
export const WISHLIST_ITEM_CREATE_FIELDS = [
  'cardId',
  'cardVariantId',
  'quantity',
  'note',
  'source',
] as const

export const WISHLIST_ITEM_READ_FIELDS = [
  'id',
  'cardId',
  'cardVariantId',
  'quantity',
  'note',
  'source',
  'createdAt',
] as const
