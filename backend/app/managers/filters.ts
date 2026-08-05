import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

export type Filter<Model extends LucidModel> = (
  query: Query<Model>,
  filters: Record<string, unknown>
) => Query<Model>

/**
 * Backs the type-to-search Autocomplete selectors, which query the database
 * rather than filtering a fixed list client-side. The list pages have no search
 * box; this exists only for those pickers.
 */
export function search<Model extends LucidModel>(
  columns: string[],
  key: string = 'search'
): Filter<Model> {
  return (query, filters) => {
    const value = filters[key]
    if (typeof value !== 'string' || value === '') return query

    return query.where((builder) => {
      for (const column of columns) {
        builder.orWhereILike(column, `%${value}%`)
      }
    })
  }
}

export function equals<Model extends LucidModel>(key: string, column: string = key): Filter<Model> {
  return (query, filters) => {
    const value = filters[key]
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      return query
    }

    return query.where(column, value)
  }
}
