import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import Permission from '#models/permission'
import BaseManager from '#managers/base_manager'
import { applySearch } from '#managers/filters'
import { createPermissionValidator, updatePermissionValidator } from '#validators/permission'

export default class PermissionManager extends BaseManager<
  typeof Permission,
  typeof createPermissionValidator,
  typeof updatePermissionValidator
> {
  protected model = Permission
  protected createValidator = createPermissionValidator
  protected updateValidator = updatePermissionValidator

  protected applyFilters(
    query: ModelQueryBuilderContract<typeof Permission, Permission>,
    filters: Record<string, unknown>
  ) {
    return applySearch(query, filters.search as string | undefined, ['name', 'slug'])
  }
}
