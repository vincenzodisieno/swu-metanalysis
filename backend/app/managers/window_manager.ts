import { DateTime } from 'luxon'
import transactionService from '#services/transaction_service'
import { baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import { tournamentScope } from '#managers/sql_scope'
import FormatChangeManager from '#managers/format_change_manager'
import type { FormatPeriod } from '#constants/format_changes'
import type { ListFilter } from '#constants/list_query'

export type WindowCount = {
  /** `all`, `week`, `month`, or the id of a period of the format; see FormatPeriod. */
  id: string
  /** Inclusive bounds, or null where the window has none on that side. */
  from: string | null
  to: string | null
  /** Registered decks inside it, which is what makes a window worth choosing. */
  entries: number
  tournaments: number
}

/**
 * How many decks each stretch of time holds, under the rest of the reader's scope.
 *
 * Picking a period is picking a sample size, and the half that decides whether the
 * answer can be read is invisible until after the choice. The set stays part of the
 * scope: the reader is choosing *when* inside what they are already looking at.
 */
export default class WindowManager {
  async getWindows(filters: ListFilter[] = []): Promise<WindowCount[]> {
    const rest = filters.filter((filter) => filter.field !== 'date')
    const days = await this.decksPerDay(rest)

    const windows: Omit<WindowCount, 'entries' | 'tournaments'>[] = [
      { id: 'all', from: null, to: null },
      { id: 'week', from: daysAgo(7), to: null },
      { id: 'month', from: daysAgo(30), to: null },
    ]
    for (const period of await this.periodsOf(rest)) {
      windows.push({ id: period.id, from: period.from, to: period.open ? null : period.to })
    }

    return windows.map((window) => ({ ...window, ...countWithin(days, window) }))
  }

  private async decksPerDay(filters: ListFilter[]): Promise<DayCount[]> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)

    const result = await trx.rawQuery(
      `select t."date"::text as day,
              count(*)::int as entries,
              count(distinct t.id)::int as tournaments
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where ${KNOWN} and t."date" <= current_date${scope.sql}
       group by 1`,
      scope.bindings
    )
    return result.rows as DayCount[]
  }

  /** Periods belong to a format and a set: without both there is nothing to cut. */
  private async periodsOf(filters: ListFilter[]): Promise<FormatPeriod[]> {
    const format = singleValue(filters, 'format')
    const set = singleValue(filters, 'set')
    if (!format || !set) return []

    const periods = await new FormatChangeManager().periods()
    return periods.filter((period) => period.format === format && period.set === set)
  }
}

type DayCount = { day: string; entries: number; tournaments: number }

function countWithin(days: DayCount[], bounds: { from: string | null; to: string | null }) {
  let entries = 0
  let tournaments = 0
  for (const row of days) {
    if (bounds.from && row.day < bounds.from) continue
    if (bounds.to && row.day > bounds.to) continue
    entries += row.entries
    tournaments += row.tournaments
  }
  return { entries, tournaments }
}

const daysAgo = (days: number) => DateTime.now().minus({ days }).toISODate() as string

function singleValue(filters: ListFilter[], field: string): string | null {
  const value = filters.find((filter) => filter.field === field)?.value
  return typeof value === 'string' ? value : null
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`
