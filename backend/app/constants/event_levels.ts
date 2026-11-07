/**
 * How far up organised play an event sits, for the "this level and above"
 * filter.
 *
 * The order is declared, not derived: melee names an event's tier in words, and
 * nothing in "Sector Qualifier" says it outranks "Planetary Qualifier". These
 * are the ranks a fresh database starts with; the ladder itself lives in the
 * `event_levels` table and is moved from the System pages, because the next
 * season will bring a tier nobody has named yet. Gaps of ten leave room to slot
 * one in, and two types on the same rank are the same level.
 *
 * A type with no rank sits at the bottom: it counts when nothing is asked for
 * and drops out of any "and above".
 */
export const DEFAULT_EVENT_LEVELS: Record<string, number> = {
  'Weekly Play': 10,
  'Online Tournament': 10,
  'Minor Tournament': 20,
  'Special Tournament': 20,
  'Store Showdown': 30,
  'Open': 30,
  'Planetary Qualifier': 40,
  'Major Tournament': 50,
  'Sector Qualifier': 60,
  'Sector Open': 60,
  'Regional Qualifier': 60,
  'Regional Championship': 70,
  'Galactic Championship Q': 75,
  'Galactic Open': 80,
  'Galactic Championship': 90,
}

/** The filter field: its value is the lowest type wanted, by name. */
export const LEVEL_FIELD = 'level'

/** A tournament's rank, zero where its type has none. */
export const levelRankSql = (alias: string) =>
  `coalesce((select el.rank from event_levels el where el.type = ${alias}.type), 0)`

/** The rank of a type given by name, as the threshold to clear. */
export const thresholdSql = (placeholder: string) =>
  `coalesce((select el.rank from event_levels el where el.type = ${placeholder}), 0)`
