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

/*
 * The two counts, written once.
 *
 * They are both selected for the row and spliced into ORDER BY and WHERE, and a
 * select alias reaches neither: sorting by an alias works in Postgres, filtering
 * by one does not. Keeping the SQL in one constant is what stops the column a
 * reader sorts by from drifting away from the number the same row shows.
 */
const TOURNAMENT_COUNT = `(select count(*) from tournaments t where t.organizer_id = organizers.id)`

const WITHOUT_STANDINGS = `(select count(*) from tournaments t
   where t.organizer_id = organizers.id
     and not exists (
       select 1 from entries e where e.tournament_id = t.id and e."rank" is not null
     ))`

export default class OrganizerManager extends ReadManager<typeof Organizer> {
  protected model = Organizer
  protected filters = [search<typeof Organizer>(['name'])]

  /**
   * Both counts sort, because they are the two questions the page is opened
   * with - who runs the most events, and who has the most left unfinalised -
   * and a table that shows a number it will not order by makes the reader page
   * through the whole list to answer either one.
   *
   * `standings` narrows rather than orders: sorting the pending count descending
   * still buries the shops that are in the clear at the bottom of an infinite
   * list, and "show me only the ones I have something to ask about" is the trip
   * anyone actually makes here.
   */
  protected modifiers: ModifierMap = {
    name: { column: 'name', operators: ['contains'], sortable: true },
    tournaments: { column: 'id', expression: TOURNAMENT_COUNT, operators: [], sortable: true },
    withoutStandings: {
      column: 'id',
      expression: WITHOUT_STANDINGS,
      operators: [],
      sortable: true,
    },
    standings: {
      column: 'id',
      // A word rather than a boolean: `eq` against an expression binds one
      // value, and 'pending'/'complete' says on the wire what true and false
      // would leave the reader of a stored query to guess.
      expression: `(case when ${WITHOUT_STANDINGS} > 0 then 'pending' else 'complete' end)`,
      operators: ['eq'],
    },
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

    return query
      .select('organizers.*')
      .select(
        db.raw(
          `${TOURNAMENT_COUNT} as "tournamentCount", ${WITHOUT_STANDINGS} as "withoutStandings"`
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
