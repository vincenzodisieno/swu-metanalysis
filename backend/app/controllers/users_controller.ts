import UserManager from '#managers/user_manager'
import UserTransformer from '#transformers/user_transformer'
import { createUserValidator, updateUserValidator, listUsersValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class UsersController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listUsersValidator)
    const manager = new UserManager()
    const users = await manager.list(params)

    return serialize(UserTransformer.paginate(users.all(), users.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.get(params.id)

    return serialize(UserTransformer.transform(user))
  }

  async store({ auth, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)
    const manager = new UserManager()
    // Named in the invitation, so the recipient knows who to ask about it.
    const inviter = auth.user
    const user = await manager.create(payload, inviter?.fullName ?? inviter?.email ?? null)

    return serialize(UserTransformer.transform(user))
  }

  /** For the invitation that never arrived; the previous link stops working. */
  async invite({ params, auth }: HttpContext) {
    const manager = new UserManager()
    const user = await manager.get(params.id)
    const inviter = auth.user
    await manager.invite(user, inviter?.fullName ?? inviter?.email ?? null)

    return { message: 'Invitation sent' }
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
