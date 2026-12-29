/**
 * What the explorer can cut the archive by, and what it can read in each piece.
 *
 * Shared with the page, which offers these and nothing else: a dimension is a `group by`
 * written on the server, never text from the request.
 */
export const EXPLORE_DIMENSIONS = [
  'deck',
  'leader',
  'base',
  'aspect',
  'leaderAspects',
  'card',
  'opponent',
  'opponentLeader',
  'player',
  'set',
  'format',
  'month',
  'week',
  'country',
  'organizer',
  'type',
  'size',
  'finish',
] as const

export type ExploreDimension = (typeof EXPLORE_DIMENSIONS)[number]

/** What a column can be. Not a card: a list plays dozens, and they would not add up to it. */
export const EXPLORE_COLUMNS = EXPLORE_DIMENSIONS.filter((dimension) => dimension !== 'card')

export type ExploreColumnDimension = (typeof EXPLORE_COLUMNS)[number]

/** Asked of a match rather than of an entry: one entry has as many as it met. */
export const OPPONENT_DIMENSIONS: readonly ExploreDimension[] = ['opponent', 'opponentLeader']

/** Read in their own order, not by size: a month out of place is a chart nobody can follow. */
export const ORDERED_DIMENSIONS: readonly ExploreDimension[] = [
  'set',
  'month',
  'week',
  'size',
  'finish',
]

export const EXPLORE_METRICS = [
  'entries',
  'share',
  'players',
  'tournaments',
  'matches',
  'winPercentage',
  'rawWinPercentage',
  'matchWinPercentage',
  'conversionLift',
  'top8',
  'titles',
] as const

export type ExploreMetric = (typeof EXPLORE_METRICS)[number]

/** The most rows an answer carries; past it a table is a file to download, not to read. */
export const EXPLORE_ROW_LIMIT = 300
export const EXPLORE_DEFAULT_ROWS = 100

/** Room sizes and finishes as bands: the upper end of each, the last one open. */
export const SIZE_BANDS = [16, 32, 64, 128] as const
export const FINISH_BANDS = [1, 8, 16, 32] as const
