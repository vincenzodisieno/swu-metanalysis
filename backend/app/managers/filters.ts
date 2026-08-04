import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

export type Filter<Model extends LucidModel> = (
  query: Query<Model>,
  filters: Record<string, unknown>
) => Query<Model>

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

/**
 * Numeric floor, for the "at least this much" presets the tables offer -
 * events of a given size, players with enough matches to judge. Ignored when
 * absent or unparseable so a stray query string cannot empty a table.
 */
export function atLeast<Model extends LucidModel>(key: string, column: string): Filter<Model> {
  return (query, filters) => {
    const value = Number(filters[key])
    if (!Number.isFinite(value)) return query

    return query.where(column, '>=', value)
  }
}

/** Same, for a raw expression such as a computed subquery. */
export function atLeastRaw<Model extends LucidModel>(
  key: string,
  expression: string
): Filter<Model> {
  return (query, filters) => {
    const value = Number(filters[key])
    if (!Number.isFinite(value)) return query

    return query.whereRaw(`(${expression}) >= ?`, [value])
  }
}

/** Present-and-true switches, spelled as strings because they arrive in a URL. */
export function flag<Model extends LucidModel>(
  key: string,
  apply: (query: Query<Model>) => Query<Model>
): Filter<Model> {
  return (query, filters) => {
    const value = filters[key]
    if (value !== true && value !== 'true' && value !== '1') return query

    return apply(query)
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
