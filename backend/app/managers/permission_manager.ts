import Permission from '#models/permission'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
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

  protected modifiers: ModifierMap = {
    name: { column: 'name', operators: ['contains'], sortable: true },
    slug: { column: 'slug', operators: ['contains'], sortable: true },
  }

  protected defaultSort: ListSort[] = [{ field: 'name', direction: 'asc' }]
}
