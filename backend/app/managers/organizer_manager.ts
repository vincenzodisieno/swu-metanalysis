import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import Organizer from '#models/organizer'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { search } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import transactionService from '#services/transaction_service'

export type OrganizerSummary = {
  tournaments: number
  players: number
  firstEvent: string | null
  lastEvent: string | null
  /** Events whose standings were never published; the reason to write to them. */
  withoutStandings: number
}

export default class OrganizerManager extends ReadManager<typeof Organizer> {
  protected model = Organizer
  protected filters = [search<typeof Organizer>(['name'])]

  protected modifiers: ModifierMap = {
    name: { column: 'name', operators: ['contains'], sortable: true },
  }

  protected defaultSort: ListSort[] = [{ field: 'name', direction: 'asc' }]

  /**
   * The two counts that make the list worth reading.
   *
   * Without them every row is a name, and the page cannot answer the only
   * question anyone brings to it - who has events still missing their standings.
   * Subqueries rather than a join and a group by, so the sort and the pagination
   * above stay about organizers.
   */
  protected preload(
    query: ModelQueryBuilderContract<typeof Organizer, Organizer>,
    context: QueryContext
  ) {
    super.preload(query, context)

    return query.select('organizers.*').select(
      db.raw(
        `(select count(*) from tournaments t where t.organizer_id = organizers.id)
           as "tournamentCount",
         (select count(*) from tournaments t
          where t.organizer_id = organizers.id
            and not exists (
              select 1 from entries e where e.tournament_id = t.id and e."rank" is not null
            )) as "withoutStandings"`
      )
    )
  }

  /**
   * What one organizer's events add up to.
   *
   * `withoutStandings` is the number the page exists for: it is the count of
   * events this organizer never finalised, and the only reason anyone would look
   * one up rather than read the tournament list.
   */
  async summary(id: number): Promise<OrganizerSummary> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select count(*)::int as tournaments,
              coalesce(sum(t.players), 0)::int as players,
              min(t.date)::text as first_event,
              max(t.date)::text as last_event,
              count(*) filter (
                where not exists (
                  select 1 from entries e
                  where e.tournament_id = t.id and e."rank" is not null
                )
              )::int as without_standings
       from tournaments t
       where t.organizer_id = :id`,
      { id }
    )

    const row = (result.rows as Record<string, unknown>[])[0]
    return {
      tournaments: Number(row?.tournaments ?? 0),
      players: Number(row?.players ?? 0),
      firstEvent: (row?.first_event as string | null) ?? null,
      lastEvent: (row?.last_event as string | null) ?? null,
      withoutStandings: Number(row?.without_standings ?? 0),
    }
  }
}
