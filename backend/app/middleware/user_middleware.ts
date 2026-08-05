import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import userService from '#services/user_service'

/**
 * Runs after silent auth, so an anonymous request simply carries on with an
 * empty store rather than failing here.
 */
export default class UserMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    const user = ctx.auth.user
    if (!user) return next()

    return userService.runWithUser(user, () => next())
  }
}
