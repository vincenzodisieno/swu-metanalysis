import Role from '#models/role'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import { createRoleValidator, updateRoleValidator } from '#validators/role'

export default class RoleManager extends BaseManager<
  typeof Role,
  typeof createRoleValidator,
  typeof updateRoleValidator
> {
  protected model = Role
  protected filters = [search<typeof Role>(['name', 'slug'])]
  protected createValidator = createRoleValidator
  protected updateValidator = updateRoleValidator
  protected relations = { permissionIds: 'permissions' }
}
