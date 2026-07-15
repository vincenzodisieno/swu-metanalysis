import RoleManager from '#managers/role_manager'
import RoleTransformer from '#transformers/role_transformer'
import { createRoleValidator, updateRoleValidator } from '#validators/role'
import { paginationValidator } from '#validators/common'
import type { HttpContext } from '@adonisjs/core/http'

export default class RolesController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(paginationValidator)
    const manager = new RoleManager()
    const roles = await manager.list(params)

    return serialize(RoleTransformer.paginate(roles.all(), roles.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new RoleManager()
    const role = await manager.get(params.id)

    return serialize(RoleTransformer.transform(role))
  }

  async store({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(createRoleValidator)
    const manager = new RoleManager()
    const role = await manager.create(payload)

    return serialize(RoleTransformer.transform(role))
  }

  async update({ params, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(updateRoleValidator, {
      meta: { id: params.id },
    })
    const manager = new RoleManager()
    const role = await manager.update(params.id, payload)

    return serialize(RoleTransformer.transform(role))
  }

  async destroy({ params }: HttpContext) {
    const manager = new RoleManager()
    await manager.delete(params.id)

    return { message: 'Role deleted successfully' }
  }
}
