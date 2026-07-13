import UserManager from '#managers/user_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'

export default class AccessTokensController {
  async store({ request, serialize }: HttpContext) {
    const manager = new UserManager()
    const { user, token } = await manager.login(request.body())

    return serialize({
      user: UserTransformer.transform(user),
      token: token.value!.release(),
    })
  }

  async destroy({ auth }: HttpContext) {
    const manager = new UserManager()
    await manager.logout(auth.getUserOrFail())

    return {
      message: 'Logged out successfully',
    }
  }
}
