/**
 * The week a tournament belongs to, spelled once.
 *
 * The game's unit is the weekend, not the calendar week: results land on
 * Saturday and Sunday, and a report published on Monday is about the two days
 * that have just gone. So a week here runs Monday to Sunday - which keeps a
 * weekend whole at the end of its own week - but it is never *named* after its
 * Monday. A reader thinks "the weekend of the 30th", not "week 35", so the
 * label is built from the Saturday and the id is the Monday only because an id
 * has to sort.
 *
 * Shared with the frontend through `$shared`, and with SQL through
 * `weekStartSql`: a page that drew its own boundary would disagree with the
 * report about which weekend a Sunday event belongs to, and nothing would say
 * which of the two was right.
 */

/** Monday, as `date_trunc('week')` already means in Postgres. */
export const WEEK_STARTS_ON = 1

const DAY_MS = 24 * 60 * 60 * 1000

/** A plain `YYYY-MM-DD`, which is how every date crosses this app's wire. */
export type IsoDate = string

const utc = (date: IsoDate): Date => new Date(`${date}T00:00:00Z`)

const iso = (date: Date): IsoDate => date.toISOString().slice(0, 10)

export const today = (): IsoDate => iso(new Date())

/** The Monday of the week the date falls in. */
export function weekStart(date: IsoDate): IsoDate {
  const at = utc(date)
  // getUTCDay is 0 on Sunday, which belongs to the week that began six days
  // earlier rather than to the one starting tomorrow.
  const weekday = at.getUTCDay()
  const back = weekday === 0 ? 6 : weekday - 1
  return iso(new Date(at.getTime() - back * DAY_MS))
}

/** The Sunday that closes the same week. */
export const weekEnd = (date: IsoDate): IsoDate =>
  iso(new Date(utc(weekStart(date)).getTime() + 6 * DAY_MS))

/** The Saturday, which is what the week is named after. */
export const weekendOf = (date: IsoDate): IsoDate =>
  iso(new Date(utc(weekStart(date)).getTime() + 5 * DAY_MS))

export const previousWeek = (date: IsoDate): IsoDate =>
  iso(new Date(utc(weekStart(date)).getTime() - 7 * DAY_MS))

export const nextWeek = (date: IsoDate): IsoDate =>
  iso(new Date(utc(weekStart(date)).getTime() + 7 * DAY_MS))

/** The bounds to filter a query by, both inclusive. */
export const weekRange = (date: IsoDate): { from: IsoDate; to: IsoDate } => ({
  from: weekStart(date),
  to: weekEnd(date),
})

/**
 * The same boundary inside a query.
 *
 * Postgres truncates to Monday, which is the whole reason WEEK_STARTS_ON is
 * that day: a rule the database already agrees with cannot drift from one
 * written in TypeScript.
 */
export const weekStartSql = (column: string): string =>
  `to_char(date_trunc('week', ${column})::date, 'YYYY-MM-DD')`

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Whether a string can be read as a day at all, before it is trusted as one. */
export const isIsoDate = (value: unknown): value is IsoDate =>
  typeof value === 'string' && ISO_DATE.test(value) && !Number.isNaN(utc(value).getTime())
