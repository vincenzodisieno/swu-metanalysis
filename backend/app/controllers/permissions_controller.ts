import PermissionManager from '#managers/permission_manager'
import PermissionTransformer from '#transformers/permission_transformer'
import { createPermissionValidator, updatePermissionValidator } from '#validators/permission'
import { paginationValidator } from '#validators/common'
import type { HttpContext } from '@adonisjs/core/http'

export default class PermissionsController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(paginationValidator)
    const manager = new PermissionManager()
    const permissions = await manager.list(params)

    return serialize(PermissionTransformer.paginate(permissions.all(), permissions.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new PermissionManager()
    const permission = await manager.get(params.id)

    return serialize(PermissionTransformer.transform(permission))
  }

  async store({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(createPermissionValidator)
    const manager = new PermissionManager()
    const permission = await manager.create(payload)

    return serialize(PermissionTransformer.transform(permission))
  }

  async update({ params, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(updatePermissionValidator, {
      meta: { id: params.id },
    })
    const manager = new PermissionManager()
    const permission = await manager.update(params.id, payload)

    return serialize(PermissionTransformer.transform(permission))
  }

  async destroy({ params }: HttpContext) {
    const manager = new PermissionManager()
    await manager.delete(params.id)

    return { message: 'Permission deleted successfully' }
  }
}
