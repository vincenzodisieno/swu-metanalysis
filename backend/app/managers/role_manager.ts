import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import Role from '#models/role'
import BaseManager from '#managers/base_manager'
import { applySearch } from '#managers/filters'
import { createRoleValidator, updateRoleValidator } from '#validators/role'

export default class RoleManager extends BaseManager<
  typeof Role,
  typeof createRoleValidator,
  typeof updateRoleValidator
> {
  protected model = Role
  protected createValidator = createRoleValidator
  protected updateValidator = updateRoleValidator

  protected applyFilters(
    query: ModelQueryBuilderContract<typeof Role, Role>,
    filters: Record<string, unknown>
  ) {
    return applySearch(query, filters.search as string | undefined, ['name', 'slug'])
  }
}
