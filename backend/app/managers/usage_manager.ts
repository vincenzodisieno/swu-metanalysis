import transactionService from '#services/transaction_service'
import { SLOW_REQUEST, USAGE_RETENTION_DAYS, type Audience } from '#constants/usage'

export type UsageTotals = {
  /** One reader on two days counts twice: nothing links one day to the next. */
  visitors: number
  views: number
  /** Percentage of the visitors on a phone. */
  phone: number
}

export type UsageReport = {
  days: { day: string; visitors: number; views: number }[]
  totals: UsageTotals
  /** The same number of days just before, to read the totals against. */
  previous: UsageTotals
  pages: { route: string; views: number; visitors: number }[]
  /** The single addresses opened most: which deck, which tournament. */
  addresses: { path: string; views: number; visitors: number }[]
  referrers: { referrer: string; visitors: number }[]
  features: { name: string; detail: string | null; times: number; visitors: number }[]
  missing: { path: string; times: number }[]
  emptySearches: { text: string; times: number }[]
  slow: { route: string; times: number; typical: number; worst: number }[]
}

type UsageScope = { days: number; audience: Audience | null }

const DEFAULT_DAYS = 30
const LIST_LIMIT = 20

export default class UsageManager {
  async report(params: { days?: number; audience?: Audience }): Promise<UsageReport> {
    const scope = { days: params.days ?? DEFAULT_DAYS, audience: params.audience ?? null }

    return {
      days: await this.days(scope),
      totals: await this.totals(scope, 0),
      previous: await this.totals(scope, scope.days),
      pages: await this.top(
        scope,
        `select route, count(*)::int as views, count(distinct visitor)::int as visitors
         from seen where name = 'view' and route is not null
         group by 1 order by visitors desc, views desc`
      ),
      addresses: await this.top(
        scope,
        // Only the pages that are many - a deck, a player: the others are the list above.
        `select path, count(*)::int as views, count(distinct visitor)::int as visitors
         from seen where name = 'view' and route like '%[%'
         group by 1 order by visitors desc, views desc`
      ),
      referrers: await this.top(
        scope,
        `select referrer, count(distinct visitor)::int as visitors
         from seen where referrer is not null and referrer <> ''
         group by 1 order by 2 desc`
      ),
      features: await this.top(
        scope,
        `select name, detail, count(*)::int as times, count(distinct visitor)::int as visitors
         from seen where name not in ('view', 'not_found', 'search_empty', '${SLOW_REQUEST}')
         group by 1, 2 order by times desc`
      ),
      missing: await this.top(
        scope,
        `select path, count(*)::int as times from seen
         where name = 'not_found' group by 1 order by 2 desc`
      ),
      emptySearches: await this.top(
        scope,
        `select lower(detail) as text, count(*)::int as times from seen
         where name = 'search_empty' and detail is not null group by 1 order by 2 desc`
      ),
      slow: await this.top(
        scope,
        `select route, count(*)::int as times,
                (percentile_cont(0.5) within group (order by value))::int as typical,
                max(value)::int as worst
         from seen where name = '${SLOW_REQUEST}' and route is not null
         group by 1 order by 2 desc`
      ),
    }
  }

  /** Every day of the window, the empty ones included: a gap in a chart is a day of zero. */
  private async days(scope: UsageScope): Promise<UsageReport['days']> {
    return this.rows(
      `select to_char(day, 'YYYY-MM-DD') as day,
              count(distinct visitor)::int as visitors,
              count(visitor)::int as views
       from generate_series(${TODAY} - (:days::int - 1), ${TODAY}, interval '1 day') as day
       left join usage_events u on (u.created_at at time zone 'Europe/Rome')::date = day
         and u.name = 'view' and (:audience::text is null or u.audience = :audience)
       group by 1 order by 1`,
      scope
    )
  }

  private async totals(scope: UsageScope, daysAgo: number): Promise<UsageTotals> {
    const [totals] = await this.rows<UsageTotals>(
      `select count(distinct visitor)::int as visitors,
              count(*)::int as views,
              coalesce(round(100.0 * count(distinct visitor) filter (where device = 'phone')
                / nullif(count(distinct visitor), 0)), 0)::int as phone
       from usage_events
       where name = 'view'
         and (created_at at time zone 'Europe/Rome')::date
           between ${TODAY} - (:days::int - 1) - :daysAgo::int and ${TODAY} - :daysAgo::int
         and (:audience::text is null or audience = :audience)`,
      { ...scope, daysAgo }
    )
    return totals
  }

  private top<Row>(scope: UsageScope, select: string): Promise<Row[]> {
    return this.rows<Row>(
      `with seen as (
         select * from usage_events
         where (created_at at time zone 'Europe/Rome')::date > ${TODAY} - :days::int
           and (:audience::text is null or audience = :audience)
       ) ${select} limit ${LIST_LIMIT}`,
      scope
    )
  }

  private async rows<Row>(sql: string, bindings: Record<string, unknown>): Promise<Row[]> {
    const result = await transactionService
      .getTransaction()
      .rawQuery(sql, bindings as Record<string, string | number>)
    return result.rows as Row[]
  }

  /** Forgets what is past keeping; returns how many events went. */
  async prune(): Promise<number> {
    const result = await transactionService
      .getTransaction()
      .rawQuery(`delete from usage_events where created_at < now() - :days * interval '1 day'`, {
        days: USAGE_RETENTION_DAYS,
      })
    return result.rowCount ?? 0
  }
}

/** The day as the people running the site live it. */
const TODAY = `(now() at time zone 'Europe/Rome')::date`
