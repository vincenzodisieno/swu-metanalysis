import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import {
  FILTER_OPERATORS,
  type FilterOperator,
  type ListFilter,
  type ListQuery,
  type ListSort,
} from '#constants/list_query'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

/**
 * What one field of a list may be narrowed and ordered by.
 *
 * The map a manager declares is a whitelist, not a convenience: `field` names
 * in a ListQuery arrive from the browser, and `column` is spliced into SQL, so
 * a field the manager did not declare has to be dropped rather than trusted.
 * Sorting is opt-in for the same reason it is useful - a column nobody can read
 * is not one a table should offer to order by.
 */
export type Modifier = {
  /** Column or select alias. Qualify it wherever the query joins. */
  column: string
  /**
   * SQL that stands in for the column, for a field derived rather than stored.
   *
   * The archetype of a deck is a rule over the base's rarity and set, not a
   * column, and a select alias cannot answer it: an alias is not visible to the
   * WHERE clause, so the expression has to be spliced in whole. It is written
   * by the manager, never by the request - the field name is still the
   * whitelist.
   */
  expression?: string
  /**
   * The whole condition, for a field no column comparison can express.
   *
   * A card's traits are a JSON array, and "has Mandalorian and Rebel" is
   * containment, not equality or a list of alternatives. Like `expression`, it
   * is the manager's SQL and never the request's: it receives a filter whose
   * field and operator the whitelist has already checked, and binds the value.
   */
  where?: (query: ModelQueryBuilderContract<LucidModel, any>, filter: ListFilter) => void
  /** Operators this field accepts; anything else is dropped. Default: all. */
  operators?: FilterOperator[]
  sortable?: boolean
  /**
   * Sort rows with no value last, whichever direction is asked for.
   *
   * Postgres puts nulls first on a descending sort, so a column that is null
   * where there is nothing to measure - a win rate with no matches behind it -
   * opens the table with the players who have never played. The absence of a
   * number is not the highest number.
   */
  nullsLast?: boolean
}

export type ModifierMap = Record<string, Modifier>

const ALL_OPERATORS: readonly FilterOperator[] = FILTER_OPERATORS

/**
 * Narrows and orders a query by a ListQuery, through the manager's whitelist.
 *
 * Anything unrecognised is skipped rather than rejected: a filter for a field
 * this list does not have is a stale link or an old bookmark, and answering it
 * with the unfiltered list is more useful than answering it with an error.
 */
export function applyListQuery<Model extends LucidModel>(
  query: Query<Model>,
  listQuery: ListQuery,
  modifiers: ModifierMap,
  defaultSort: ListSort[] = []
): Query<Model> {
  for (const filter of listQuery.filters) applyFilter(query, filter, modifiers)

  const requested = listQuery.sort.filter((sort) => modifiers[sort.field]?.sortable)
  // An explicit sort replaces whatever the manager ordered by in preload():
  // appended, it would only ever be a tiebreak behind that ordering, which
  // looks from the outside like the column header doing nothing.
  if (requested.length > 0) query.clearOrder()

  for (const { field, direction } of requested.length > 0 ? requested : defaultSort) {
    const modifier = modifiers[field]
    if (!modifier) continue
    const order = direction === 'desc' ? 'desc' : 'asc'
    const nulls = modifier.nullsLast ? ' nulls last' : ''

    if (modifier.expression) {
      query.orderByRaw(`(${modifier.expression}) ${order}${nulls}`)
    } else if (modifier.nullsLast) {
      query.orderByRaw(`?? ${order}${nulls}`, [modifier.column])
    } else {
      query.orderBy(modifier.column, direction)
    }
  }

  /*
   * The primary key, always last, as a tiebreak nothing else can supply.
   *
   * Every one of these sorts has ties - two players on the same match count,
   * two tournaments on the same date - and Postgres is free to return tied
   * rows in a different order on every query. Paged over, that means a row can
   * arrive twice while another never arrives at all, which is exactly what an
   * infinite list does. It also made the same list come back in a different
   * order at a different page size, so returning to a position by row index
   * landed somewhere else entirely.
   */
  query.orderBy(query.model.primaryKey, 'asc')

  return query
}

/**
 * The same operators against a derived value.
 *
 * Only the three a derived field is ever asked for; a range over an expression
 * would need the expression twice and there is nothing that wants one.
 */
function applyToExpression<Model extends LucidModel>(
  query: Query<Model>,
  expression: string,
  filter: ListFilter
): void {
  const { value } = filter

  switch (filter.operator) {
    case 'eq':
      if (Array.isArray(value)) return
      query.whereRaw(`(${expression}) = ?`, [value as string | number])
      return

    case 'in': {
      const values = Array.isArray(value) ? value : [value]
      if (values.length === 0) return
      const placeholders = values.map(() => '?').join(', ')
      query.whereRaw(`(${expression}) in (${placeholders})`, values as (string | number)[])
      return
    }

    case 'contains':
      if (typeof value !== 'string' || value === '') return
      query.whereRaw(`(${expression}) ilike ?`, [`%${value}%`])
      return

    default:
      return
  }
}

function applyFilter<Model extends LucidModel>(
  query: Query<Model>,
  filter: ListFilter,
  modifiers: ModifierMap
): void {
  const modifier = modifiers[filter.field]
  if (!modifier) return
  if (!(modifier.operators ?? ALL_OPERATORS).includes(filter.operator)) return

  const { column, expression } = modifier
  const { value } = filter

  if (modifier.where) return modifier.where(query as never, filter)
  if (expression) return applyToExpression(query, expression, filter)

  switch (filter.operator) {
    case 'eq':
      if (Array.isArray(value)) return
      query.where(column, value)
      return

    case 'in': {
      const values = Array.isArray(value) ? value : [value]
      // An empty selection means "no choice made", not "match nothing" - the
      // filter bar leaves the field in place while its last chip is removed.
      if (values.length === 0) return
      query.whereIn(column, values as (string | number)[])
      return
    }

    case 'contains':
      if (typeof value !== 'string' || value === '') return
      query.whereILike(column, `%${value}%`)
      return

    case 'gte':
      if (Array.isArray(value)) return
      query.where(column, '>=', value)
      return

    case 'lte':
      if (Array.isArray(value)) return
      query.where(column, '<=', value)
      return

    case 'between':
      if (!Array.isArray(value) || value.length !== 2) return
      query.whereBetween(column, [value[0], value[1]])
      return
  }
}
