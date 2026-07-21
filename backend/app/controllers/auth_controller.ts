import UserManager from '#managers/user_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import { signupValidator, loginValidator } from '#validators/user'

export default class AuthController {
  async signup({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(signupValidator)
    const manager = new UserManager()
    const { user, token } = await manager.signup(payload)
    const permissions = await user.loadPermissions()

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: token.value!.release(),
    })
  }

  async login({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(loginValidator)
    const manager = new UserManager()
    const { user, token } = await manager.login(payload)
    const permissions = await user.loadPermissions()

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: token.value!.release(),
    })
  }

  async logout({ auth }: HttpContext) {
    const manager = new UserManager()
    await manager.logout(auth.getUserOrFail())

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
