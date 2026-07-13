import RoleManager from '#managers/role_manager'
import RoleTransformer from '#transformers/role_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class RolesController {
  async index({ serialize }: HttpContext) {
    const manager = new RoleManager()
    const roles = await manager.list()

    return serialize(RoleTransformer.transform(roles))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new RoleManager()
    const role = await manager.get(params.id)

    return serialize(RoleTransformer.transform(role))
  }

  async store({ request, serialize }: HttpContext) {
    const manager = new RoleManager()
    const role = await manager.create(request.body())

    return serialize(RoleTransformer.transform(role))
  }

  async update({ params, request, serialize }: HttpContext) {
    const manager = new RoleManager()
    const role = await manager.update(params.id, request.body())

    return serialize(RoleTransformer.transform(role))
  }

  async destroy({ params }: HttpContext) {
    const manager = new RoleManager()
    await manager.delete(params.id)

    return { message: 'Role deleted successfully' }
  }
}
