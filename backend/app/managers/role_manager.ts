import Role from '#models/role'
import BaseManager from '#managers/base_manager'
import { createRoleValidator, updateRoleValidator } from '#validators/role'

export default class RoleManager extends BaseManager<
  typeof Role,
  typeof createRoleValidator,
  typeof updateRoleValidator
> {
  protected model = Role
  protected createValidator = createRoleValidator
  protected updateValidator = updateRoleValidator
}
