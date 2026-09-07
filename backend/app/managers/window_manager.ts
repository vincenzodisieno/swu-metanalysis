import { DateTime } from 'luxon'
import transactionService from '#services/transaction_service'
import { baseArchetypeSql, leaderLabelSql, SET_IN_ORDER } from '#constants/star_wars'
import { tournamentScope } from '#managers/sql_scope'
import FormatChangeManager from '#managers/format_change_manager'
import type { ListFilter } from '#constants/list_query'

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`

/** Days back, for the two windows that are simply "recently". */
const ROLLING = { week: 7, month: 30 } as const

export const TIME_WINDOWS = ['week', 'month', 'period', 'set', 'all'] as const
export type TimeWindow = (typeof TIME_WINDOWS)[number]

export type WindowCount = {
  id: TimeWindow
  /** Inclusive lower bound, or null where the window has none. */
  from: string | null
  /** The set this window narrows to, where it narrows to one. */
  set: string | null
  /** Registered decks inside it, which is what makes a window worth choosing. */
  entries: number
  tournaments: number
}

/**
 * The handful of scopes worth one click, each with the size of the sample it
 * would give.
 *
 * A filter bar asks the reader to construct a question; most of the time the
 * question is one of five, and the useful half of the answer - "is there enough
 * in there to read" - is invisible until after they have chosen. Counting them
 * up front turns picking a scope into picking a sample size.
 *
 * The windows are computed here rather than in the browser because two of them
 * are facts about the archive: which set is the current one, and when the
 * current stretch of the format opened. The page would otherwise have to
 * assemble them from the facets and could assemble them differently.
 */
export default class WindowManager {
  async getWindows(filters: ListFilter[] = []): Promise<WindowCount[]> {
    const trx = transactionService.getTransaction()

    /*
     * Every window is counted under the same rest-of-scope: the format, the
     * country, the event type. Date and set are what the windows themselves
     * decide, so a date already in the filters would count each window inside
     * the reader's previous choice and report five identical numbers.
     */
    const rest = filters.filter((filter) => filter.field !== 'date' && filter.field !== 'set')
    const scope = tournamentScope(rest)

    const format = String(
      filters.find((filter) => filter.field === 'format' && !Array.isArray(filter.value))?.value ??
        ''
    )

    const [currentSet, periodFrom] = await Promise.all([
      this.currentSet(rest),
      this.currentPeriodStart(format),
    ])

    const today = DateTime.now().toISODate() as string
    const back = (days: number) => DateTime.now().minus({ days }).toISODate() as string

    const bounds: Record<TimeWindow, { from: string | null; set: string | null }> = {
      week: { from: back(ROLLING.week), set: null },
      month: { from: back(ROLLING.month), set: null },
      period: { from: periodFrom, set: currentSet },
      set: { from: null, set: currentSet },
      all: { from: null, set: null },
    }

    const result = await trx.rawQuery(
      `select
         count(*) filter (where t."date" >= :week)::int as "weekEntries",
         count(distinct t.id) filter (where t."date" >= :week)::int as "weekEvents",
         count(*) filter (where t."date" >= :month)::int as "monthEntries",
         count(distinct t.id) filter (where t."date" >= :month)::int as "monthEvents",
         count(*) filter (
           where (nullif(:periodFrom, '')::date is null or t."date" >= nullif(:periodFrom, '')::date)
             and (nullif(:currentSet, '') is null or t."set" = :currentSet)
         )::int as "periodEntries",
         count(distinct t.id) filter (
           where (nullif(:periodFrom, '')::date is null or t."date" >= nullif(:periodFrom, '')::date)
             and (nullif(:currentSet, '') is null or t."set" = :currentSet)
         )::int as "periodEvents",
         count(*) filter (
           where nullif(:currentSet, '') is null or t."set" = :currentSet
         )::int as "setEntries",
         count(distinct t.id) filter (
           where nullif(:currentSet, '') is null or t."set" = :currentSet
         )::int as "setEvents",
         count(*)::int as "allEntries",
         count(distinct t.id)::int as "allEvents"
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where ${KNOWN} and t."date" <= :today${scope.sql}`,
      /*
       * The two that can be absent are bound as empty strings and turned back
       * into nulls inside the statement with `nullif`: the driver's binding type
       * has no null, and Postgres does not promise to skip the far side of an
       * `or` - so an empty string reaching a `::date` cast failed the whole
       * query rather than being the missing bound it stands for.
       */
      {
        ...scope.bindings,
        week: bounds.week.from ?? '',
        month: bounds.month.from ?? '',
        periodFrom: periodFrom ?? '',
        currentSet: currentSet ?? '',
        today,
      }
    )

    const row = (result.rows as Record<string, unknown>[])[0] ?? {}
    const num = (key: string) => Number(row[key] ?? 0)

    return TIME_WINDOWS.map((id) => ({
      id,
      from: bounds[id].from,
      set: bounds[id].set,
      entries: num(`${id}Entries`),
      tournaments: num(`${id}Events`),
    }))
  }

  /** The newest set in release order that anybody has actually played in scope. */
  private async currentSet(rest: ListFilter[]): Promise<string | null> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(rest)

    const result = await trx.rawQuery(
      `select distinct t."set" as set
       from tournaments t
       where t."set" <> ''${scope.sql}`,
      scope.bindings
    )

    const played = (result.rows as Record<string, unknown>[]).map((row) => String(row.set))
    return [...SET_IN_ORDER].reverse().find((set) => played.includes(set)) ?? played.at(-1) ?? null
  }

  /**
   * When the stretch the format is currently in opened.
   *
   * Null without a format: periods belong to one, and "the current period" of
   * every format at once is not a period. Null too where the format has never
   * been cut, because then the period is the set and the set window says it.
   */
  private async currentPeriodStart(format: string): Promise<string | null> {
    if (!format) return null

    const periods = await new FormatChangeManager().periods()
    const open = periods.find((period) => period.format === format && period.open)
    return open?.from ?? null
  }
}
