import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export const AUTH_COOKIE_NAME = 'access_token'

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
