import UserManager from '#managers/user_manager'
import UserTransformer from '#transformers/user_transformer'
import { createUserValidator, updateUserValidator } from '#validators/user'
import { paginationValidator } from '#validators/common'
import type { HttpContext } from '@adonisjs/core/http'

export default class UsersController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(paginationValidator)
    const manager = new UserManager()
    const users = await manager.list(params)

    return serialize(UserTransformer.paginate(users.all(), users.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.get(params.id)

    return serialize(UserTransformer.transform(user))
  }

  async store({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)
    const manager = new UserManager()
    const user = await manager.create(payload)

    return serialize(UserTransformer.transform(user))
  }

  async update({ params, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(updateUserValidator, {
      meta: { id: params.id },
    })
    const manager = new UserManager()
    const user = await manager.update(params.id, payload)

    return serialize(UserTransformer.transform(user))
  }

  async destroy({ params }: HttpContext) {
    const manager = new UserManager()
    await manager.delete(params.id)

    return { message: 'User deleted successfully' }
  }
}
