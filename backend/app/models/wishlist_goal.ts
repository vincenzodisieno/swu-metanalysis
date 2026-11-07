import { WishlistGoalSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import type { WishCounting } from '#constants/wishlist'

export default class WishlistGoal extends WishlistGoalSchema {
  @column()
  declare counting: WishCounting

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}

/** What a client may write. The owner comes from the session, never the body. */
export const WISHLIST_GOAL_CREATE_FIELDS = ['set', 'copies', 'counting'] as const

export const WISHLIST_GOAL_READ_FIELDS = ['id', 'set', 'copies', 'counting', 'createdAt'] as const
