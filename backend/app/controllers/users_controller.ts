import UserManager from '#managers/user_manager'
import UserTransformer from '#transformers/user_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class UsersController {
  async index({ serialize }: HttpContext) {
    const manager = new UserManager()
    const users = await manager.list()

    return serialize(UserTransformer.transform(users))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.get(params.id)

    return serialize(UserTransformer.transform(user))
  }

  async store({ request, serialize }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.create(request.body())

    return serialize(UserTransformer.transform(user))
  }

  async update({ params, request, serialize }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.update(params.id, request.body())

    return serialize(UserTransformer.transform(user))
  }

  async destroy({ params }: HttpContext) {
    const manager = new UserManager()
    await manager.delete(params.id)

    return { message: 'User deleted successfully' }
  }
}
