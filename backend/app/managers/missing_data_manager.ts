import Tournament from '#models/tournament'
import JobManager from '#managers/job_manager'
import transactionService from '#services/transaction_service'

export type BrokenDay = {
  /** The day a re-import would be asked for; the job walks days, not links. */
  date: string
  meleeLinks: string[]
  tournaments: number
  /** Entries that published a list the import never turned into cards. */
  entries: number
}

export type MissingSummary = {
  /** Recoverable: the list is on melee and the import did not read it. */
  brokenDecklists: number
  brokenDays: number
  /** The organizer never finalised the event. Nothing here can fix it. */
  withoutStandings: number
  /** The player never published a list. Nothing to recover at all. */
  neverPublished: number
}

export default class MissingDataManager {
  /**
   * The three ways a tournament can be incomplete, counted.
   *
   * Kept apart because the remedy differs and only one of them is ours: a
   * decklist the import failed to read comes back by asking again, standings
   * come back only if the organizer publishes them, and a list a player never
   * uploaded never existed. Merging them into one "missing data" number would
   * suggest the third is a job somebody forgot to run.
   */
  async summary(): Promise<MissingSummary> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select
         count(*) filter (
           where e.decklist_url is not null and not exists (
             select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main'
           )
         )::int as broken,
         count(*) filter (where e.decklist_url is null)::int as never_published
       from entries e`
    )

    const days = await trx.rawQuery(
      `select count(distinct t.date)::int as days
       from entries e
       join tournaments t on t.id = e.tournament_id
       where e.decklist_url is not null and not exists (
         select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main'
       )`
    )

    const standings = await trx.rawQuery(
      `select count(*)::int as pending
       from tournaments t
       where not exists (
         select 1 from entries e where e.tournament_id = t.id and e."rank" is not null
       )`
    )

    const row = (result.rows as Record<string, unknown>[])[0]

    return {
      brokenDecklists: Number(row?.broken ?? 0),
      brokenDays: Number((days.rows as Record<string, unknown>[])[0]?.days ?? 0),
      withoutStandings: Number((standings.rows as Record<string, unknown>[])[0]?.pending ?? 0),
      neverPublished: Number(row?.never_published ?? 0),
    }
  }

  /**
   * The days worth re-importing, heaviest first.
   *
   * Grouped by day rather than listed by tournament because that is the unit the
   * import takes, and because the failures come in days: a run that stumbled
   * took every event of that afternoon with it. Ordering by how much each day
   * recovers puts the one worth a single click at the top.
   */
  async brokenDays(limit = 50): Promise<BrokenDay[]> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select t.date::text as date,
              count(distinct t.id)::int as tournaments,
              count(*)::int as entries,
              array_agg(distinct t.melee_link) as links
       from entries e
       join tournaments t on t.id = e.tournament_id
       where e.decklist_url is not null and not exists (
         select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main'
       )
       group by t.date
       order by count(*) desc
       limit :limit`,
      { limit }
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      date: String(row.date),
      tournaments: Number(row.tournaments),
      entries: Number(row.entries),
      meleeLinks: (row.links as string[]) ?? [],
    }))
  }

  /** Re-reads one day's broken tournaments, and only those. */
  async repairDay(date: string, userId?: number | null) {
    const trx = transactionService.getTransaction()

    const tournaments = await Tournament.query({ client: trx })
      .where('date', date)
      .whereExists((query) =>
        query
          .from('entries')
          .whereRaw('entries.tournament_id = tournaments.id')
          .whereNotNull('entries.decklist_url')
          .whereNotExists((inner) =>
            inner
              .from('deck_cards')
              .whereRaw('deck_cards.entry_id = entries.id')
              .where('deck_cards.zone', 'main')
          )
      )

    return new JobManager().reimportTournaments(tournaments, userId)
  }
}
