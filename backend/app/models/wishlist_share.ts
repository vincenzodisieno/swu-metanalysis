import { WishlistShareSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class WishlistShare extends WishlistShareSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}

/** Nothing here is written by a client: the token is made by the server. */
export const WISHLIST_SHARE_READ_FIELDS = ['token', 'createdAt'] as const
