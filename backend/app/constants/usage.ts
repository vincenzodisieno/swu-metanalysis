/** What the site counts. The page sends these names and the server refuses any other. */
export const USAGE_EVENTS = [
  'view',
  'not_found',
  'filter',
  'search',
  'search_empty',
  'export',
  'deck_check',
  /** A pasted list nobody could read. Only that it happened: the list stays with the reader. */
  'deck_unreadable',
  'explore',
  /** Another market or another currency; which one is in the detail. */
  'prices_chosen',
  'year_shared',
  'mission_shown',
  'mission_started',
  'mission_skipped',
  'mission_done',
] as const

/** The one the others are read against: a page somebody opened. */
export const PAGE_VIEW: (typeof USAGE_EVENTS)[number] = 'view'

export type UsageEventName = (typeof USAGE_EVENTS)[number]

/** Written by the server itself, never accepted from a page. */
export const SLOW_REQUEST = 'slow_request'

/** Past this a reader has noticed they are waiting. */
export const SLOW_REQUEST_MS = 3_000

/**
 * Who a visit belongs to. Kept apart so that the people running the site do not read
 * their own clicks as an audience.
 */
export const AUDIENCES = ['visitor', 'member', 'admin'] as const
export type Audience = (typeof AUDIENCES)[number]

export const DEVICES = ['phone', 'desktop'] as const
export type Device = (typeof DEVICES)[number]

export const USAGE_WINDOWS = [7, 30, 90] as const

/** Long enough to compare a season with the one before it. */
export const USAGE_RETENTION_DAYS = 200

/** Where a failure happened: in the browser, drawing the page, or answering the API. */
export const ERROR_SOURCES = ['browser', 'render', 'api'] as const
export type ErrorSource = (typeof ERROR_SOURCES)[number]
