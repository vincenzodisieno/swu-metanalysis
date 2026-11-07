/**
 * What a list page asks the API for: which rows, in which order.
 *
 * One shape for every list, declared here because both sides have to agree on
 * it - the frontend builds the object, the backend turns it into SQL. A page
 * describes its filters as data rather than as query parameters of its own, so
 * adding a filter is a line in a descriptor array on one side and a line in a
 * modifier map on the other, and nothing in between has to change.
 *
 * Travels as one JSON-encoded query parameter rather than as bracketed keys:
 * `filters` is an array of objects, and every layer between here and the
 * controller - the fetch client, the query string, the validator - has its own
 * opinion about how to spell that.
 */
export const FILTER_OPERATORS = ['eq', 'in', 'contains', 'gte', 'lte', 'between'] as const

export type FilterOperator = (typeof FILTER_OPERATORS)[number]

/** `in` takes a list, `between` takes exactly two bounds, the rest take one. */
export type FilterValue = string | number | boolean | (string | number)[]

export type ListFilter = {
  field: string
  operator: FilterOperator
  value: FilterValue
}

export const SORT_DIRECTIONS = ['asc', 'desc'] as const

export type SortDirection = (typeof SORT_DIRECTIONS)[number]

export type ListSort = {
  field: string
  direction: SortDirection
}

export type ListQuery = {
  filters: ListFilter[]
  sort: ListSort[]
}

/** The query parameter the encoded object travels in. */
export const LIST_QUERY_PARAM = 'q'

export const EMPTY_LIST_QUERY: ListQuery = { filters: [], sort: [] }

export function encodeListQuery(query: ListQuery): string {
  return JSON.stringify(query)
}

/**
 * Parses the parameter back, treating anything malformed as "no query at all".
 *
 * A list that answers with everything is a better failure than a 500: the
 * parameter is only ever a narrowing of the list, so losing it costs the reader
 * nothing they cannot re-apply. Whether the fields inside are ones this list
 * actually has is a separate question, settled by the modifier map.
 */
export function decodeListQuery(raw: unknown): ListQuery {
  if (typeof raw !== 'string' || raw.trim() === '') return { filters: [], sort: [] }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { filters: [], sort: [] }
  }

  if (typeof parsed !== 'object' || parsed === null) return { filters: [], sort: [] }
  const source = parsed as { filters?: unknown; sort?: unknown }

  return {
    filters: Array.isArray(source.filters) ? source.filters.filter(isListFilter) : [],
    sort: Array.isArray(source.sort) ? source.sort.filter(isListSort) : [],
  }
}

function isFilterValue(value: unknown): value is FilterValue {
  if (Array.isArray(value)) {
    return value.every((item) => typeof item === 'string' || typeof item === 'number')
  }
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

function isListFilter(value: unknown): value is ListFilter {
  if (typeof value !== 'object' || value === null) return false
  const filter = value as Partial<ListFilter>
  return (
    typeof filter.field === 'string' &&
    FILTER_OPERATORS.includes(filter.operator as FilterOperator) &&
    isFilterValue(filter.value)
  )
}

function isListSort(value: unknown): value is ListSort {
  if (typeof value !== 'object' || value === null) return false
  const sort = value as Partial<ListSort>
  return typeof sort.field === 'string' && SORT_DIRECTIONS.includes(sort.direction as SortDirection)
}

/**
 * The tournament attributes every data page narrows by.
 *
 * Named once so the meta, matchup, tournament and player lists all spell them
 * the same way - they end up in four different queries, and a page filtering by
 * `country` while another expects `tournamentCountry` is the kind of drift this
 * exists to prevent.
 */
export const TOURNAMENT_SCOPE_FIELDS = [
  'format',
  'country',
  'set',
  'type',
  /*
   * "This tier and above", named by the lowest tier wanted. Sticky like the
   * type it ranks: a reader who only reads qualifiers reads only qualifiers on
   * every page. See DEFAULT_EVENT_LEVELS.
   */
  'level',
  'date',
  /*
   * One event, by id, which is how a tournament's own page asks the meta
   * queries the questions the meta page asks of a whole season. Not offered on
   * a filter bar anywhere - nobody picks an event out of ten thousand from a
   * dropdown - and deliberately not sticky: see STICKY_SCOPE_FIELDS.
   */
  'tournament',
] as const

export type TournamentScopeField = (typeof TOURNAMENT_SCOPE_FIELDS)[number]

/**
 * Placement is deliberately not one of the above: it narrows the decks inside
 * an event, not the events, so it applies to `entries` and would be wrong to
 * hand to a query that only joins `tournaments`.
 */
export const PLACEMENT_FIELD = 'placement'

/** The cuts offered as a choice. Any positive integer works on the wire. */
export const PLACEMENT_CUTS = [8, 16, 32, 64] as const

/**
 * What survives a navigation, stored per user.
 *
 * The tournament attributes plus the cut, because those are settings - which
 * slice of the archive the reader is working in - and following a deck from the
 * meta table into its card list is one question, not two. Everything else on a
 * filter bar is a search box: a name typed to find one player belongs to that
 * visit and would be baffling to find still applied a day later.
 */
export const STICKY_SCOPE_FIELDS = [
  ...TOURNAMENT_SCOPE_FIELDS.filter((field) => field !== 'tournament'),
  PLACEMENT_FIELD,
] as const
