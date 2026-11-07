import {
  PLACEMENT_FIELD,
  TOURNAMENT_SCOPE_FIELDS,
  type ListFilter,
  type TournamentScopeField,
} from '#constants/list_query'
import { LEVEL_FIELD, levelRankSql, thresholdSql } from '#constants/event_levels'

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
  // Never read as a column: see the level branch below.
  level: 'type',
  date: 'date',
  tournament: 'id',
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

    // A tier and everything ranked at or above it, whatever operator was sent.
    if (filter.field === LEVEL_FIELD) {
      if (typeof value !== 'string' || value === '') continue
      clauses.push(`${levelRankSql(alias)} >= ${thresholdSql(bind(value))}`)
      continue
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

/**
 * Narrows to the decks that made a cut, rather than to whole events.
 *
 * The filter bar can only send `eq`, so the value is the cut itself - 8 means
 * "finished 8th or better", not "finished 8th". Every event is measured by the
 * same absolute placement: normalising by field size would make a 12-player
 * store showdown's top 8 count as heavily as a 400-player qualifier's, which is
 * the opposite of why anyone asks for the cut.
 *
 * `rank` is null on an entry with no recorded standing, and null fails the
 * comparison, so those drop out - which is right, an unplaced deck did not make
 * any cut.
 *
 * The bind is named after the alias so the same cut can be applied to both
 * sides of a self-joined match without the two clauses fighting over one name.
 */
export function entryScope(filters: ListFilter[], alias = 'e'): SqlScope {
  const filter = filters.find((candidate) => candidate.field === PLACEMENT_FIELD)
  if (!filter || Array.isArray(filter.value)) return EMPTY_SCOPE

  const cut = Number(filter.value)
  if (!Number.isInteger(cut) || cut < 1) return EMPTY_SCOPE

  // Only at an event that is over: until then the rank is the round in progress.
  return {
    sql: ` and ${alias}."rank" <= :es_${alias}
      and exists (select 1 from tournaments ft where ft.id = ${alias}.tournament_id and ft.finished)`,
    bindings: { [`es_${alias}`]: cut },
  }
}

/** Safe because each builder names its binds under its own prefix. */
export function mergeScopes(...scopes: SqlScope[]): SqlScope {
  return {
    sql: scopes.map((scope) => scope.sql).join(''),
    bindings: Object.assign({}, ...scopes.map((scope) => scope.bindings)),
  }
}
