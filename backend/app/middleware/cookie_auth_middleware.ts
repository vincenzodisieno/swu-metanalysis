import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export const AUTH_COOKIE_NAME = 'access_token'

/**
 * Lets the access-tokens guard (header-only by design) also work with the
 * httpOnly cookie set on login: if a request carries no Authorization
 * header but does carry the auth cookie, lift the cookie value into the
 * header before the auth guard runs. Must be registered before
 * @adonisjs/auth's initialize_auth_middleware.
 */
export default class CookieAuthMiddleware {
  async handle({ request }: HttpContext, next: NextFn) {
    if (!request.header('authorization')) {
      const token = request.cookie(AUTH_COOKIE_NAME)
      if (token) {
        request.request.headers.authorization = `Bearer ${token}`
      }
    }

    return next()
  }
}
