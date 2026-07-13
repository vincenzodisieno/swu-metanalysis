import Permission from '#models/permission'
import BaseManager from '#managers/base_manager'
import { createPermissionValidator, updatePermissionValidator } from '#validators/permission'

export default class PermissionManager extends BaseManager<
  typeof Permission,
  typeof createPermissionValidator,
  typeof updatePermissionValidator
> {
  protected model = Permission
  protected createValidator = createPermissionValidator
  protected updateValidator = updatePermissionValidator
}
