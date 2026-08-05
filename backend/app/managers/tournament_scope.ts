import {
  TOURNAMENT_SCOPE_FIELDS,
  type ListFilter,
  type TournamentScopeField,
} from '#constants/list_query'

/**
 * The same tournament filters as the list pages, for the queries that are raw
 * SQL rather than a Lucid builder.
 *
 * Meta, matchups and the player table are aggregates over matches, written as
 * raw statements because they group and self-join in ways the builder cannot
 * express. They still have to answer to the filter bar, so this turns the same
 * ListFilter array into a fragment to splice into their WHERE clauses.
 *
 * Nothing from the request reaches the statement as text: the field is looked
 * up in the map below and the value always leaves as a bound parameter.
 */
const COLUMNS: Record<TournamentScopeField, string> = {
  format: 'format',
  country: 'country',
  set: 'set',
  type: 'type',
  date: 'date',
}

export type SqlScope = {
  /** Already prefixed with `and`, or empty. Safe to append to any WHERE. */
  sql: string
  /** Named, in the shape Lucid's rawQuery takes. */
  bindings: Record<string, string | number | boolean>
}

export const EMPTY_SCOPE: SqlScope = { sql: '', bindings: {} }

export function tournamentScope(filters: ListFilter[], alias = 't'): SqlScope {
  const clauses: string[] = []
  const bindings: Record<string, string | number | boolean> = {}
  let index = 0

  for (const filter of filters) {
    if (!TOURNAMENT_SCOPE_FIELDS.includes(filter.field as TournamentScopeField)) continue
    const column = `${alias}."${COLUMNS[filter.field as TournamentScopeField]}"`
    const { value } = filter

    const bind = (bound: string | number | boolean) => {
      const name = `ts_${index++}`
      bindings[name] = bound
      return `:${name}`
    }

    switch (filter.operator) {
      case 'eq':
        if (Array.isArray(value)) break
        clauses.push(`${column} = ${bind(value)}`)
        break

      case 'in': {
        const values = Array.isArray(value) ? value : [value]
        if (values.length === 0) break
        clauses.push(`${column} in (${values.map((item) => bind(item)).join(', ')})`)
        break
      }

      case 'contains':
        if (typeof value !== 'string' || value === '') break
        clauses.push(`${column} ilike ${bind(`%${value}%`)}`)
        break

      case 'gte':
        if (Array.isArray(value)) break
        clauses.push(`${column} >= ${bind(value)}`)
        break

      case 'lte':
        if (Array.isArray(value)) break
        clauses.push(`${column} <= ${bind(value)}`)
        break

      case 'between':
        if (!Array.isArray(value) || value.length !== 2) break
        clauses.push(`${column} between ${bind(value[0])} and ${bind(value[1])}`)
        break
    }
  }

  return {
    sql: clauses.length === 0 ? '' : ` and ${clauses.join(' and ')}`,
    bindings,
  }
}
