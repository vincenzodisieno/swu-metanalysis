import { DateTime } from 'luxon'
import transactionService from '#services/transaction_service'
import UpcomingTournament from '#models/upcoming_tournament'
import { weekStart, weekEnd, weekendOf, nextWeek, type IsoDate } from '#constants/weeks'

/** How far ahead the calendar looks. Four weekends is a season's worth of plans. */
export const CALENDAR_WEEKS = 4

export type UpcomingEvent = {
  id: number
  date: IsoDate
  name: string
  /** What is played there, in the archive's three words. */
  format: string
  /** What kind of event it is, with the format taken off the end of it. */
  tier: string
  city: string
  country: string
  players: number | null
  meleeLink: string | null
  infoUrl: string | null
  /** The listing it was copied from, so a reader can go and check it. */
  sourceUrl: string
  /**
   * Whether this announcement has already turned into a result on our side.
   *
   * The point of showing a calendar at all is the gap between what was announced
   * and what arrived, so a row that has been imported is not dropped - it is
   * marked, and the ones still missing are the difference.
   */
  imported: boolean
}

/** One row as the listing prints it, before it is a record of anything. */
export type AnnouncedEvent = {
  date: IsoDate
  name: string
  format: string
  city: string
  country: string
  players: number | null
  meleeLink: string | null
  infoUrl: string | null
}

export type Replaced = { saved: number; removed: number }

/**
 * The listing writes tier and format in one field - "Planetary Qualifier Limited" -
 * and leaves Premier out. Compared whole with a reader's format, the calendar was empty
 * for everybody looking at Premier.
 */
const EVENT_FORMAT = `case
  when u.format ilike '%limited' then 'Limited'
  when u.format ilike '%eternal' then 'Eternal'
  else 'Premier'
end`
const EVENT_TIER = `trim(regexp_replace(u.format, '\\s*(limited|eternal|premier)$', '', 'i'))`

export type CalendarWeek = {
  /** The Monday, because an id has to sort. */
  week: IsoDate
  /** The Saturday, which is what a week is called. */
  weekend: IsoDate
  events: UpcomingEvent[]
  imported: number
}

/**
 * The weekends that have not happened yet.
 *
 * Everything else in this app is about events that are over; this is the only
 * thing it knows before the fact, and it knows it because somebody else
 * publishes the list. That dependency is the reason the rows carry their source
 * and the reason nothing is inferred from them: an announced event is a claim,
 * not a record, and it is shown as one.
 */
export default class UpcomingManager {
  /**
   * The next few weeks, one bucket each, with what has already been imported.
   *
   * Buckets are built from the week boundaries rather than from the rows, so a
   * weekend with nothing announced is an empty week in the answer instead of a
   * gap the page has to notice - "nothing announced" is itself the answer to
   * "what is on next weekend".
   */
  async getCalendar(
    scope: { format?: string; country?: string } = {},
    weeks: number = CALENDAR_WEEKS
  ): Promise<CalendarWeek[]> {
    const today = DateTime.now().toISODate() as string
    const first = weekStart(today)

    const buckets: CalendarWeek[] = []
    let cursor = first
    for (let index = 0; index < weeks; index += 1) {
      buckets.push({ week: cursor, weekend: weekendOf(cursor), events: [], imported: 0 })
      cursor = nextWeek(cursor)
    }

    const from = first
    const to = weekEnd(buckets[buckets.length - 1].week)

    const byWeek = new Map(buckets.map((bucket) => [bucket.week, bucket]))

    for (const event of await this.announcedBetween(from, to, scope)) {
      const bucket = byWeek.get(weekStart(event.date))
      if (!bucket) continue

      bucket.events.push(event)
      if (event.imported) bucket.imported += 1
    }

    return buckets
  }

  /** Every event announced for those days, both included, in the order they are played. */
  async announcedBetween(
    from: IsoDate,
    to: IsoDate,
    scope: { format?: string; country?: string } = {}
  ): Promise<UpcomingEvent[]> {
    /*
     * Matched against our own archive in the query rather than in two passes:
     * by the melee event where the listing named one, and otherwise by the day
     * and the town, which the archive writes inside "shop, town, country". The
     * second is a weaker key on purpose - a town that runs two events on one
     * Saturday would collapse into one - but the alternative is calling an
     * imported event missing, which is the failure that would make the whole
     * column not worth showing.
     */
    const rows = await transactionService.getTransaction().rawQuery(
      `select u.id, to_char(u."date", 'YYYY-MM-DD') as "date", u.name,
              ${EVENT_FORMAT} as format, ${EVENT_TIER} as tier,
              u.city, u.country, u.players,
              u.melee_link as "meleeLink", u.info_url as "infoUrl",
              u.source_url as "sourceUrl",
              exists (
                select 1 from tournaments t
                where (
                  (u.melee_link is not null and t.melee_link = u.melee_link)
                  or (u.melee_link is null and t."date" = u."date" and u.city <> ''
                      and position(lower(u.city) in lower(t.location)) > 0)
                )
              ) as imported
       from upcoming_tournaments u
       where u."date" between :from and :to
         and (nullif(:format, '') is null or ${EVENT_FORMAT} = :format)
         and (nullif(:country, '') is null or u.country = :country)
       order by u."date" asc, u.name asc`,
      /*
       * Bound as empty strings and turned back into nulls with `nullif`, for
       * the same reason WindowManager does it: the driver's binding type has no
       * null, and Postgres does not promise to skip the far side of an `or`.
       */
      { from, to, format: scope.format ?? '', country: scope.country ?? '' }
    )

    return (rows.rows as Record<string, unknown>[]).map((row) => ({
      id: Number(row.id),
      date: String(row.date),
      name: String(row.name),
      format: String(row.format),
      tier: String(row.tier),
      city: String(row.city),
      country: String(row.country),
      players: row.players === null ? null : Number(row.players),
      meleeLink: row.meleeLink === null ? null : String(row.meleeLink),
      infoUrl: row.infoUrl === null ? null : String(row.infoUrl),
      sourceUrl: String(row.sourceUrl),
      imported: row.imported === true,
    }))
  }

  /** Replaces the announcements one scrape covered, and only those. */
  async replace(events: AnnouncedEvent[], sourceUrl: string): Promise<Replaced> {
    const trx = transactionService.getTransaction()

    const days = events.map((event) => event.date).sort()
    const from = days[0] ?? (DateTime.now().toISODate() as string)
    const to = days[days.length - 1] ?? from

    const seen = new Set<string>()
    const key = (date: IsoDate, name: string) => `${date}|${name}`
    let saved = 0

    for (const event of events) {
      // The listing has been seen to repeat a row across its own pages, and the
      // unique index would refuse the second one and lose the whole batch.
      if (seen.has(key(event.date, event.name))) continue
      seen.add(key(event.date, event.name))

      const existing = await UpcomingTournament.query({ client: trx })
        .where('date', event.date)
        .where('name', event.name)
        .first()

      const row = existing ?? new UpcomingTournament()
      row.useTransaction(trx)
      /*
       * Cast once, here: the column is a `date` and its `prepare` takes the
       * `YYYY-MM-DD` the listing prints, but the model's type is the DateTime
       * that comes back out of it. Converting to a DateTime instead would mean
       * choosing a timezone for a day that does not have one.
       */
      row.merge({ ...event, sourceUrl } as unknown as Partial<UpcomingTournament>)
      await row.save()
      saved += 1
    }

    /*
     * Only inside the window that was scraped: the listing is somebody else's
     * whole list, so a row that has left it was cancelled or renamed and would
     * otherwise be an event this page promises and nobody runs - but a scrape
     * that only reached next month must not delete the rest of the calendar.
     */
    const inWindow = await UpcomingTournament.query({ client: trx })
      .whereBetween('date', [from, to])
      .select('id', 'date', 'name')

    const gone = inWindow
      .filter((row) => !seen.has(key(row.date.toISODate() as string, row.name)))
      .map((row) => row.id)

    if (gone.length > 0) {
      await UpcomingTournament.query({ client: trx }).whereIn('id', gone).delete()
    }

    return { saved, removed: gone.length }
  }
}
