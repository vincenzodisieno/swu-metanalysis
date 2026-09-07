import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import type { ModifierMap } from '#managers/modifiers'
import { EMPTY_SCOPE, tournamentScope, type SqlScope } from '#managers/sql_scope'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import {
  decodeListQuery,
  LIST_QUERY_PARAM,
  type ListFilter,
  type ListSort,
} from '#constants/list_query'

export type PlayerTournament = {
  id: number
  type: string
  /** A calendar day, sent as YYYY-MM-DD so no zone can shift it in transit. */
  date: string
  format: string
  set: string
  country: string
  players: number
  placement: number | null
  wins: number
  losses: number
  draws: number
  leader: string | null
  base: string | null
  aspect: string | null
  entryId: number | null
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')

/** An entry with its archetype resolved; see MetaManager for the same idea. */
const ARCHETYPE_JOIN = `
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

export default class PlayerManager extends ReadManager<typeof Player> {
  protected model = Player

  protected modifiers: ModifierMap = {
    name: { column: 'players.name', operators: ['contains'], sortable: true },
    tournamentCount: { column: 'tournamentCount', operators: [], sortable: true },
    matchCount: { column: 'matchCount', operators: [], sortable: true },
    matchWinPercentage: { column: 'matchWinPercentage', operators: [], sortable: true },
    gameWinPercentage: { column: 'gameWinPercentage', operators: [], sortable: true },
    lastSeen: { column: 'lastSeen', operators: [], sortable: true },
  }

  /** The busiest players first, which is what a scouting table is read for. */
  protected defaultSort: ListSort[] = [{ field: 'matchCount', direction: 'desc' }]

  /**
   * The tournament filters, held for preload() to splice into its subqueries.
   *
   * Every number on this table is an aggregate over a player's entries, so a
   * filter on the tournaments those entries belong to has to reach inside each
   * subquery rather than sit in the outer WHERE. list() resolves it before the
   * query is built; a manager is constructed per request, so there is nothing
   * to reset.
   */
  private scope: SqlScope = EMPTY_SCOPE

  async list(params: Parameters<ReadManager<typeof Player>['list']>[0] = {}) {
    this.scope = tournamentScope(decodeListQuery(params?.[LIST_QUERY_PARAM]).filters)
    return super.list(params)
  }

  /*
   * The list is a scouting table, so it carries the numbers you would actually
   * sort a field by: how much a player has played, how they did, their best
   * finish, what they play and when they were last seen.
   *
   * All of it comes from one grouped join rather than one correlated subquery
   * per number. The default sort is on an aggregate, so Postgres has to have
   * every player's aggregate in hand before it can take a page of twenty -
   * eight correlated subqueries meant eight index lookups per player in the
   * table, which is the shape that held up in development and timed out in
   * production. Grouping entries once and hash-joining the result reads the
   * table a single time regardless of how many players there are.
   *
   * Left, not inner: get() has to answer for a player with nothing inside the
   * current filter. The list drops them through the EXISTS guard below.
   *
   * Byes are left out of every rate, as they are in the meta reports: an
   * unpaired round is a property of the bracket, not of the player.
   *
   * Everything hangs off entries now, so "tournaments played" is a count of
   * entries rather than a distinct count over matches.
   */
  protected preload(
    query: ModelQueryBuilderContract<typeof Player, Player>,
    context: QueryContext
  ) {
    super.preload(query, context)

    // tournaments is joined whether or not anything is being filtered on it, so
    // the one scope fragment applies - an unfiltered join costs a primary key
    // lookup.
    const { sql: scope, bindings } = this.scope

    query
      .select('players.*')
      .joinRaw(
        `left join (
           select e.player_id as player_id,
                  count(distinct e.id) as "tournamentCount",
                  count(m.id) as "matchCount",
                  coalesce(sum(m.wins), 0) as "gameWins",
                  coalesce(sum(m.wins + m.losses + m.draws), 0) as "gamePlayed",
                  count(*) filter (where m.winner = 'player') as "matchWins",
                  case when count(m.id) = 0 then 0
                       else round(
                         (count(*) filter (where m.winner = 'player')
                          + count(*) filter (where m.winner = 'draw') / 2.0)
                         * 100.0 / count(m.id), 1)
                  end as "matchWinPercentage",
                  case when coalesce(sum(m.wins + m.losses + m.draws), 0) = 0 then 0
                       else round(
                         (sum(m.wins) + sum(m.draws) / 2.0)
                         * 100.0 / sum(m.wins + m.losses + m.draws), 1)
                  end as "gameWinPercentage",
                  to_char(max(t.date), 'YYYY-MM-DD') as "lastSeen"
           from entries e
           join tournaments t on t.id = e.tournament_id
           left join matches m
             on m.entry_id = e.id and m.opponent_entry_id is not null
           where true${scope}
           group by e.player_id
         ) stats on stats.player_id = players.id`,
        bindings
      )
      .select(
        db.raw(
          `coalesce(stats."tournamentCount", 0) as "tournamentCount",
           coalesce(stats."matchCount", 0) as "matchCount",
           coalesce(stats."gameWins", 0) as "gameWins",
           coalesce(stats."gamePlayed", 0) as "gamePlayed",
           coalesce(stats."matchWins", 0) as "matchWins",
           coalesce(stats."matchWinPercentage", 0) as "matchWinPercentage",
           coalesce(stats."gameWinPercentage", 0) as "gameWinPercentage",
           stats."lastSeen" as "lastSeen"`
        ),
        /*
         * The last archetype the player registered, not the one they registered
         * most often.
         *
         * A career spans sets: what somebody played twenty events with two
         * formats ago says less about them than what they brought on Sunday, and
         * this line sits under a name in a list somebody is scanning to find out
         * who is on what. Unresolved lists are skipped rather than shown as
         * Unknown - that is a gap in the import, not a deck.
         *
         * Left correlated, unlike the rest: nothing sorts on it, so it is only
         * ever evaluated for the twenty rows a page actually returns.
         */
        db.raw(
          `(select ${LEADER} || ' / ' || ${BASE}
            from entries e ${ARCHETYPE_JOIN}
            join tournaments t on t.id = e.tournament_id
            where e.player_id = players.id and ${LEADER} <> 'Unknown'${scope}
            order by t.date desc, e.id desc
            limit 1) as "latestArchetype"`,
          bindings
        )
      )

    // A player with nothing inside the filter is not a player with zeroes, it
    // is a player who does not belong in this table at all.
    // The joined aggregate already answers that, so this needs no second pass.
    if (context === 'list') query.whereRaw(`stats.player_id is not null`)

    return query
  }

  /**
   * A player's record under whatever filters the caller sends, empty included.
   *
   * The page asks for the whole career by default and narrows only when the
   * reader works the bar, so the stats block has to be computed from the same
   * rows the table lists rather than from a scope fixed here.
   */
  async getWithTournaments(id: number | string, filters: ListFilter[] = []) {
    this.scope = tournamentScope(filters)
    const player = await this.get(id)
    const trx = transactionService.getTransaction()
    const { sql: scope, bindings } = this.scope

    // The placement comes off the entry itself now, rather than from matching
    // the player's name against a leaderboard JSON blob.
    const result = await trx.rawQuery(
      `select t.id as id,
              t.type as type,
              to_char(t.date, 'YYYY-MM-DD') as date,
              t.format as format,
              t.set as "set",
              t.country as country,
              t.players as players,
              e.id as "entryId",
              e.rank as placement,
              ${LEADER} as leader,
              ${BASE} as base,
              ${ASPECT} as aspect,
              coalesce(sum(m.wins), 0)::int as wins,
              coalesce(sum(m.losses), 0)::int as losses,
              coalesce(sum(m.draws), 0)::int as draws
       from entries e
       join tournaments t on t.id = e.tournament_id
       ${ARCHETYPE_JOIN}
       left join matches m on m.entry_id = e.id
       where e.player_id = :playerId${scope}
       group by t.id, t.type, t.date, t.format, t.set, t.country, t.players, e.id, e.rank,
                lc.id, lc.name, lc.subtitle, bc.id, bc.name, bc.rarity, bc.set, bc.aspects,
                e.leader_name, e.base_name
       order by t.date desc`,
      { playerId: player.id, ...bindings }
    )

    const tournaments: PlayerTournament[] = (result.rows as Record<string, unknown>[]).map(
      (row) => ({
        id: Number(row.id),
        type: String(row.type),
        date: String(row.date),
        format: String(row.format),
        set: String(row.set),
        country: String(row.country),
        players: Number(row.players),
        placement: row.placement === null ? null : Number(row.placement),
        wins: Number(row.wins ?? 0),
        losses: Number(row.losses ?? 0),
        draws: Number(row.draws ?? 0),
        leader: row.leader === null ? null : String(row.leader),
        base: row.base === null ? null : String(row.base),
        aspect: row.aspect === null ? null : String(row.aspect),
        entryId: row.entryId === null ? null : Number(row.entryId),
      })
    )

    const games = tournaments.reduce((sum, t) => sum + t.wins + t.losses + t.draws, 0)
    const wins = tournaments.reduce((sum, t) => sum + t.wins, 0)
    const placements = tournaments
      .map((t) => t.placement)
      .filter((rank): rank is number => rank !== null)

    return {
      id: player.id,
      name: player.name,
      profileImageUrl: player.profileImageUrl,
      tournaments,
      stats: {
        tournaments: tournaments.length,
        games,
        gameWinPercentage: games > 0 ? Number(((wins / games) * 100).toFixed(1)) : 0,
        bestPlacement: placements.length > 0 ? Math.min(...placements) : null,
        top8: tournaments.filter((t) => t.placement !== null && t.placement <= 8).length,
      },
    }
  }
}
