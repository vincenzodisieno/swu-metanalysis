import PermissionManager from '#managers/permission_manager'
import PermissionTransformer from '#transformers/permission_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class PermissionsController {
  async index({ serialize }: HttpContext) {
    const manager = new PermissionManager()
    const permissions = await manager.list()

    return serialize(PermissionTransformer.transform(permissions))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new PermissionManager()
    const permission = await manager.get(params.id)

    return serialize(PermissionTransformer.transform(permission))
  }

  async store({ request, serialize }: HttpContext) {
    const manager = new PermissionManager()
    const permission = await manager.create(request.body())

    return serialize(PermissionTransformer.transform(permission))
  }

  async update({ params, request, serialize }: HttpContext) {
    const manager = new PermissionManager()
    const permission = await manager.update(params.id, request.body())

    return serialize(PermissionTransformer.transform(permission))
  }

  async destroy({ params }: HttpContext) {
    const manager = new PermissionManager()
    await manager.delete(params.id)

    return { message: 'Permission deleted successfully' }
  }
}
