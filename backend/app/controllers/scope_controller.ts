import UserManager from '#managers/user_manager'
import { saveScopeValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class ScopeController {
  async show({ auth }: HttpContext) {
    return { data: new UserManager().getScope(auth.getUserOrFail()) }
  }

  async update({ auth, request }: HttpContext) {
    const { q } = await request.validateUsing(saveScopeValidator)
    const manager = new UserManager()

    return { data: await manager.saveScope(auth.getUserOrFail(), q) }
  }
}
