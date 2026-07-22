import app from '@adonisjs/core/services/app'
import UserManager from '#managers/user_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import { signupValidator, loginValidator } from '#validators/user'
import { AUTH_COOKIE_NAME } from '#middleware/cookie_auth_middleware'

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: app.inProduction,
  path: '/',
  maxAge: '30d',
}

export default class AuthController {
  async signup({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(signupValidator)
    const manager = new UserManager()
    const { user, token } = await manager.signup(payload)
    const permissions = await user.loadPermissions()
    const tokenValue = token.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  async login({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(loginValidator)
    const manager = new UserManager()
    const { user, token } = await manager.login(payload)
    const permissions = await user.loadPermissions()
    const tokenValue = token.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  async logout({ auth, response }: HttpContext) {
    const manager = new UserManager()
    await manager.logout(auth.getUserOrFail())
    response.clearCookie(AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS)

    return {
      message: 'Logged out successfully',
    }
  }

  async profile({ auth, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const permissions = await user.loadPermissions()

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
    })
  }
}
