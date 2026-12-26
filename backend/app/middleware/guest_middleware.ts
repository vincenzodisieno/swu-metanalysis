import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export const GUEST_READONLY_CODE = 'E_GUEST_READONLY'

/** Reading, plus leaving, and what a page or its reader says about how it is doing. */
const ALLOWED = new Set(['GET', 'HEAD', 'OPTIONS'])
const ALLOWED_PATHS = new Set([
  '/api/v1/account/logout',
  '/api/v1/feedback',
  '/api/v1/usage',
  '/api/v1/usage/errors',
])

/**
 * The guest account may read the site and change nothing in it.
 *
 * One rule rather than a check in every controller: a guest is defined by what
 * they cannot do, and spreading that definition across thirty handlers means
 * the thirty-first is written without it. Refusing by method is the version
 * that stays true as endpoints are added, because a new way to change something
 * is a new POST and it is caught without anybody remembering to.
 *
 * The code travels in the body so the client can say "register to do this"
 * rather than "something went wrong" - which is the whole point of letting
 * somebody in to look around.
 */
export default class GuestMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const user = ctx.auth?.user

    if (
      user?.isGuest &&
      !ALLOWED.has(ctx.request.method()) &&
      !ALLOWED_PATHS.has(ctx.request.url())
    ) {
      return ctx.response.forbidden({
        errors: [
          {
            message: 'Guests can look around; an account is needed to change anything',
            code: GUEST_READONLY_CODE,
          },
        ],
      })
    }

    return next()
  }
}
