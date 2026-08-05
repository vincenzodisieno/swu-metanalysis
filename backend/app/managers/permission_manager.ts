import Permission from '#models/permission'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import { createPermissionValidator, updatePermissionValidator } from '#validators/permission'

export default class PermissionManager extends BaseManager<
  typeof Permission,
  typeof createPermissionValidator,
  typeof updatePermissionValidator
> {
  protected model = Permission
  protected filters = [search<typeof Permission>(['name', 'slug'])]
  protected createValidator = createPermissionValidator
  protected updateValidator = updatePermissionValidator
}
