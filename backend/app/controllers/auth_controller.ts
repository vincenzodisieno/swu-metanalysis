import UserManager from '#managers/user_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'

export default class AuthController {
  async signup({ request, serialize }: HttpContext) {
    const manager = new UserManager()
    const { user, token } = await manager.signup(request.body())

    return serialize({
      user: UserTransformer.transform(user),
      token: token.value!.release(),
    })
  }

  async login({ request, serialize }: HttpContext) {
    const manager = new UserManager()
    const { user, token } = await manager.login(request.body())

    return serialize({
      user: UserTransformer.transform(user),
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
    return serialize(UserTransformer.transform(auth.getUserOrFail()))
  }
}
