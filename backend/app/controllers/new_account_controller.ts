import UserManager from '#managers/user_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'

export default class NewAccountController {
  async store({ request, serialize }: HttpContext) {
    const manager = new UserManager()
    const { user, token } = await manager.signup(request.body())

    return serialize({
      user: UserTransformer.transform(user),
      token: token.value!.release(),
    })
  }
}
