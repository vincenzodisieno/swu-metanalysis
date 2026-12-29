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

export type SeasonStanding = {
  playerId: number
  name: string
  events: number
  points: number
  wins: number
  losses: number
  draws: number
  bestPlacement: number | null
  titles: number
}

export type Season = {
  /** The expansion the season is of; null for everything they ever ran. */
  set: string | null
  /** The expansions they ran events in, the newest first. */
  sets: string[]
  events: number
  standings: SeasonStanding[]
}

/** Every event ever, where the caller would otherwise get the newest expansion. */
export const ALL_SEASONS = 'all'

/** A shop's regulars and then some; past it, nobody is looking for themselves any more. */
const STANDINGS_LIMIT = 100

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

  /**
   * The league table of one expansion: everybody who played at this organizer's events,
   * by the points their events gave them.
   *
   * Three for a match won and one for a draw, as every event counts them, a bye included:
   * who was left without an opponent did not lose the round. The record beside the points
   * leaves byes out: over a season it is read to compare people, not to add the points up.
   */
  async season(id: number, asked: string | null): Promise<Season> {
    const sets = await this.setsPlayed(id)
    const set = asked === ALL_SEASONS ? null : (asked ?? sets[0] ?? null)
    const trx = transactionService.getTransaction()
    const scope = `t.organizer_id = :id${set ? ' and t.set = :set' : ''}`
    const bindings = { id, ...(set ? { set } : {}) }

    const events = await trx.rawQuery(
      `select count(*)::int as events from tournaments t
       where ${scope} and exists (select 1 from entries e where e.tournament_id = t.id)`,
      bindings
    )
    const standings = await trx.rawQuery(
      `select p.id as "playerId", p.name,
              count(*)::int as events,
              sum(run.points)::int as points,
              sum(run.wins)::int as wins,
              sum(run.losses)::int as losses,
              sum(run.draws)::int as draws,
              min(e.rank) filter (where t.finished) as "bestPlacement",
              count(*) filter (where t.finished and e.rank = 1)::int as titles
       from entries e
       join tournaments t on t.id = e.tournament_id
       join players p on p.id = e.player_id
       cross join lateral (
         select 3 * count(*) filter (where m.winner = 'player')
                  + count(*) filter (where m.winner = 'draw') as points,
                count(*) filter (where m.winner = 'player' and ${PAIRED}) as wins,
                count(*) filter (where m.winner = 'opponent' and ${PAIRED}) as losses,
                count(*) filter (where m.winner = 'draw' and ${PAIRED}) as draws
         from matches m
         where m.entry_id = e.id
       ) run
       where ${scope}
       group by p.id
       order by points desc, wins desc, "bestPlacement" nulls last, p.name
       limit ${STANDINGS_LIMIT}`,
      bindings
    )

    return {
      set,
      sets,
      events: Number(events.rows[0]?.events ?? 0),
      standings: standings.rows as SeasonStanding[],
    }
  }

  private async setsPlayed(id: number): Promise<string[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select t.set, max(t.date) as latest
       from tournaments t
       where t.organizer_id = :id
       group by t.set
       order by latest desc`,
      { id }
    )
    return (result.rows as { set: string }[]).map((row) => row.set)
  }
}

const PAIRED = `m.opponent_entry_id is not null`
