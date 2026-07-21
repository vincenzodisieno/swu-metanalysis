import type { LucidModel } from '@adonisjs/lucid/types/model'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

/**
 * OR's a case-insensitive LIKE across `columns`. Shared by managers whose
 * list filters include a free-text `search` field (roles, permissions,
 * users) so the matching logic stays identical across all of them.
 */
export function applySearch<Model extends LucidModel>(
  query: ModelQueryBuilderContract<Model, InstanceType<Model>>,
  search: string | undefined,
  columns: string[]
): ModelQueryBuilderContract<Model, InstanceType<Model>> {
  if (!search) return query

  return query.where((builder) => {
    for (const column of columns) {
      builder.orWhereILike(column, `%${search}%`)
    }
  })
}
