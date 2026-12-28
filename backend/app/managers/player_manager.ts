import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { ModelPaginator } from '@adonisjs/lucid/orm'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { applyListQuery, type ModifierMap } from '#managers/modifiers'
import { EMPTY_SCOPE, mergeScopes, tournamentScope, type SqlScope } from '#managers/sql_scope'
import responseCache from '#services/response_cache_service'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import {
  AT_CUT,
  CUT_ODDS,
  MADE_CUT,
  PALMARES_EVENT,
  cutStrength,
  shrinkage,
  type Sample,
} from '#managers/meta_manager'
import { DEFAULT_PAGE, DEFAULT_PER_PAGE } from '#constants/pagination'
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
  /** Null while the event is still being played, as well as where it published no standings. */
  placement: number | null
  finished: boolean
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
/** The other side of a match, resolved the same way; see MetaManager. */
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')
const OPP_ASPECT = aspectSql('obc', 'oe.base_name')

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
    rating: { column: 'rating', operators: [], sortable: true, nullsLast: true },
    // Sorted by how far the rate clears what was expected of the player's events, as the
    // meta table is: a rate alone ranks whoever played only small events first.
    conversion: { column: 'conversionLift', operators: [], sortable: true, nullsLast: true },
    consistency: { column: 'consistency', operators: [], sortable: true, nullsLast: true },
    top8: { column: 'top8', operators: [], sortable: true },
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

  /**
   * How hard each of the three rates is pulled: win rate and consistency toward
   * the field, the cut rate toward what the player's own events made likely.
   *
   * No smoothing at all until they are computed: `get()` answers for one player
   * and has no field to read, and a strength of zero leaves the raw rate, which
   * is what that page already showed.
   */
  private priors: Record<'win' | 'consistency', { mean: number; strength: number }> = {
    win: { mean: 0.5, strength: 0 },
    consistency: { mean: 0.5, strength: 0 },
  }
  private cutPull = 0

  /**
   * Reading every match in the archive takes a second, and this page did it three times:
   * for the field, to count the players and to list them. The field is remembered, and it
   * already says how many players there are.
   */
  async list(params: Parameters<ReadManager<typeof Player>['list']>[0] = {}) {
    const asked = decodeListQuery(params?.[LIST_QUERY_PARAM])
    this.scope = tournamentScope(asked.filters)
    const { players, cutPull, ...priors } = await this.rememberedField()
    this.priors = priors
    this.cutPull = cutPull

    const name = nameIn(asked.filters)
    if (name) {
      this.scope = mergeScopes(this.scope, onlyPlayersNamed(name))
      return super.list(params)
    }

    const page = params?.page ?? DEFAULT_PAGE
    const perPage = params?.perPage ?? DEFAULT_PER_PAGE
    const query = applyListQuery(this.query('list'), asked, this.modifiers, this.defaultSort)
    const rows = await query.forPage(page, perPage)
    const answer = new ModelPaginator(players, perPage, page, ...rows)
    answer.namingStrategy = Player.namingStrategy
    return answer
  }

  private rememberedField() {
    return responseCache.remember(`players:${JSON.stringify(this.scope)}`, () => this.readPriors())
  }

  /**
   * The spread of the whole field, read once per request, so a page of twenty
   * can be sorted by a corrected rate.
   *
   * It has to be the field and not the page: the correction asks "is this rate
   * real or is it a small sample", and that question is answered by how far
   * players genuinely differ from each other - which the twenty rows in front of
   * somebody cannot say. The same method the meta table uses, on the same
   * filters; narrowing to one country narrows the field it is measured against,
   * which is the honest behaviour.
   */
  private async readPriors() {
    const trx = transactionService.getTransaction()
    const { sql: scope, bindings } = this.scope

    const result = await trx.rawQuery(
      `with ${this.entryStatsSql(scope)}
       select player_id,
              sum(matches)::int as matches,
              sum(match_wins)::float8 + sum(match_draws)::float8 / 2 as wins,
              count(*) filter (where at_cut)::int as cut_entries,
              count(*) filter (where at_cut and made_cut)::int as cut_made,
              coalesce(sum(odds) filter (where at_cut), 0)::float8 as cut_expected,
              count(*) filter (where matches > 0)::int as played,
              count(*) filter (where matches > 0 and match_wins > match_losses)::int as won
       from per_entry
       group by player_id`,
      bindings
    )

    const rows = result.rows as Record<string, unknown>[]
    const samples = (success: (row: Record<string, unknown>) => number, trial: string): Sample[] =>
      rows.map((row) => ({ successes: success(row), trials: Number(row[trial] ?? 0) }))

    return {
      players: rows.length,
      win: shrinkage(samples((row) => Number(row.wins ?? 0), 'matches')),
      consistency: shrinkage(samples((row) => Number(row.won ?? 0), 'played')),
      cutPull: cutStrength(
        rows.map((row) => ({
          entries: Number(row.cut_entries ?? 0),
          made: Number(row.cut_made ?? 0),
          expected: Number(row.cut_expected ?? 0),
        }))
      ),
    }
  }

  /**
   * One row per entry, which is what the three new rates are counted over.
   *
   * A career is a list of events, not a pile of matches: "how often do they
   * leave an event with a winning record" cannot be asked of matches summed
   * together, and neither can a Top 8. The old query grouped straight to the
   * player and could answer neither.
   */
  private entryStatsSql(scope: string): string {
    return `per_entry as (
         select e.id, e.player_id, e.rank, t.date,
                ${AT_CUT} as at_cut,
                ${MADE_CUT} as made_cut,
                ${CUT_ODDS} as odds,
                (${PALMARES_EVENT}) as counts,
                count(m.id) as matches,
                count(*) filter (where m.winner = 'player') as match_wins,
                count(*) filter (where m.winner = 'draw') as match_draws,
                count(*) filter (where m.winner = 'opponent') as match_losses,
                coalesce(sum(m.wins), 0) as game_wins,
                coalesce(sum(m.wins + m.losses + m.draws), 0) as games
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join matches m
           on m.entry_id = e.id and m.opponent_entry_id is not null
         where true${scope}
         group by e.id, t.id
       )`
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
           with ${this.entryStatsSql(scope)}
           select player_id,
                  count(*) as "tournamentCount",
                  sum(matches) as "matchCount",
                  sum(game_wins) as "gameWins",
                  sum(games) as "gamePlayed",
                  sum(match_wins) as "matchWins",
                  sum(match_draws) as "matchDraws",
                  count(*) filter (where at_cut) as "cutEntries",
                  count(*) filter (where at_cut and made_cut) as "cutMade",
                  coalesce(sum(odds) filter (where at_cut), 0) as "cutExpected",
                  count(*) filter (where matches > 0) as "playedEvents",
                  count(*) filter (where matches > 0 and match_wins > match_losses)
                    as "winningEvents",
                  count(*) filter (where counts and rank = 1) as "titles",
                  count(*) filter (where counts and rank <= 8) as "top8",
                  case when sum(matches) = 0 then 0
                       else round(
                         (sum(match_wins) + sum(match_draws) / 2.0) * 100.0 / sum(matches), 1)
                  end as "matchWinPercentage",
                  case when sum(games) = 0 then 0
                       else round(sum(game_wins) * 100.0 / sum(games), 1)
                  end as "gameWinPercentage",
                  to_char(max(date), 'YYYY-MM-DD') as "lastSeen"
           from per_entry
           group by player_id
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
           coalesce(stats."cutEntries", 0) as "cutEntries",
           coalesce(stats."cutMade", 0) as "cutMade",
           coalesce(stats."playedEvents", 0) as "playedEvents",
           coalesce(stats."winningEvents", 0) as "winningEvents",
           coalesce(stats."titles", 0) as "titles",
           coalesce(stats."top8", 0) as "top8",
           coalesce(stats."matchWinPercentage", 0) as "matchWinPercentage",
           coalesce(stats."gameWinPercentage", 0) as "gameWinPercentage",
           stats."lastSeen" as "lastSeen"`
        ),
        /*
         * The three corrected rates, computed in SQL because the table is sorted
         * by them and sorting happens before a page is taken. Null where there is
         * nothing to correct - no matches, or no event with a cut - so those
         * players sort last instead of inheriting the field's average and
         * appearing to have earned it.
         */
        db.raw(
          `case when coalesce(stats."matchCount", 0) = 0 then null
                else round(
                  (((stats."matchWins" + stats."matchDraws" / 2.0)
                    + :winStrength::float8 * :winMean::float8)
                   / (stats."matchCount" + :winStrength::float8) * 100)::numeric, 1)
           end as "rating",
           case when coalesce(stats."cutEntries", 0) = 0 then null
                else round(
                  ((stats."cutMade" + :cutPull::float8 * stats."cutExpected" / stats."cutEntries")
                   / (stats."cutEntries" + :cutPull::float8) * 100)::numeric, 1)
           end as "conversion",
           case when coalesce(stats."cutEntries", 0) = 0 then null
                else round((stats."cutExpected" / stats."cutEntries" * 100)::numeric, 1)
           end as "expectedConversion",
           case when coalesce(stats."cutExpected", 0) = 0 then null
                else ((stats."cutMade" + :cutPull::float8 * stats."cutExpected" / stats."cutEntries")
                      / (stats."cutEntries" + :cutPull::float8))
                     / (stats."cutExpected" / stats."cutEntries")
           end as "conversionLift",
           case when coalesce(stats."playedEvents", 0) = 0 then null
                else round(
                  ((stats."winningEvents" + :consistencyStrength::float8 * :consistencyMean::float8)
                   / (stats."playedEvents" + :consistencyStrength::float8) * 100)::numeric, 1)
           end as "consistency"`,
          {
            winMean: this.priors.win.mean,
            winStrength: this.priors.win.strength,
            cutPull: this.cutPull,
            consistencyMean: this.priors.consistency.mean,
            consistencyStrength: this.priors.consistency.strength,
          }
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
          `(select json_build_object('leader', ${LEADER}, 'base', ${BASE}, 'aspect', ${ASPECT})
            from entries e ${ARCHETYPE_JOIN}
            join tournaments t on t.id = e.tournament_id
            where e.player_id = players.id and ${LEADER} <> 'Unknown'${scope}
            order by t.date desc, e.id desc
            limit 1) as "latestDeck"`,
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
  /**
   * What this player plays, and how it goes - the two questions the page exists
   * to answer, which the record and the tournament list only hint at.
   *
   * Its own call rather than more of `getWithTournaments`: four aggregates over
   * every match somebody has played is work the page should not wait for, and a
   * reader who opened it to check a placement never asks for them.
   *
   * A match is won where its game wins outnumber its losses, not where the
   * entry placed: a record is made of matches, and a deck that goes 2-1 in games
   * has won. Byes carry no opponent and are left out of everything here - the
   * bracket gave them, no deck earned them.
   */
  async getInsights(id: number | string, filters: ListFilter[] = []) {
    this.scope = tournamentScope(filters)
    const player = await this.get(id)
    const trx = transactionService.getTransaction()
    const { sql: scope, bindings } = this.scope
    const args = { playerId: player.id, ...bindings }

    const PLAYED = `m.opponent_entry_id is not null`
    const MATCH_WON = `${PLAYED} and m.wins > m.losses`
    /*
     * A deck nobody published is not an archetype, and listed as one it wins:
     * the entries with no list at all outnumber any real deck a player brought.
     * Their matches still count in the record and in the trend - they were
     * played - but they name nothing, so they are left out of the two lists that
     * are about names. Same rule the meta table uses.
     */
    const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`
    const OPP_KNOWN = `not (${OPP_LEADER} = 'Unknown' and ${OPP_BASE} = 'Unknown')`
    /* Under three matches a personal record is a coin toss with a percentage. */
    const ENOUGH = 3

    const archetypes = await trx.rawQuery(
      `select ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect,
              count(distinct e.id)::int as entries,
              count(*) filter (where ${PLAYED})::int as matches,
              count(*) filter (where ${MATCH_WON})::int as "matchWins",
              min(e.rank) filter (where t.finished) as best
       from entries e
       join tournaments t on t.id = e.tournament_id
       ${ARCHETYPE_JOIN}
       left join matches m on m.entry_id = e.id
       where e.player_id = :playerId and ${KNOWN}${scope}
       group by 1, 2, 3
       order by entries desc, matches desc`,
      args
    )

    const matchups = await trx.rawQuery(
      `select ${OPP_LEADER} as leader, ${OPP_BASE} as base, ${OPP_ASPECT} as aspect,
              count(*)::int as matches,
              count(*) filter (where m.wins > m.losses)::int as "matchWins"
       from matches m
       join entries e on e.id = m.entry_id
       join tournaments t on t.id = e.tournament_id
       join entries oe on oe.id = m.opponent_entry_id
       left join cards olc on olc.id = oe.leader_card_id
       left join cards obc on obc.id = oe.base_card_id
       where e.player_id = :playerId and ${OPP_KNOWN}${scope}
       group by 1, 2, 3
       having count(*) >= ${ENOUGH}
       order by matches desc, "matchWins" desc`,
      args
    )

    const opponents = await trx.rawQuery(
      `select p.id, p.name, p.profile_image_url as "profileImageUrl",
              count(*)::int as matches,
              count(*) filter (where m.wins > m.losses)::int as "matchWins"
       from matches m
       join entries e on e.id = m.entry_id
       join tournaments t on t.id = e.tournament_id
       join entries oe on oe.id = m.opponent_entry_id
       join players p on p.id = oe.player_id
       where e.player_id = :playerId${scope}
       group by p.id, p.name, p.profile_image_url
       having count(*) > 1
       order by matches desc, p.name
       limit 10`,
      args
    )

    const trend = await trx.rawQuery(
      `select to_char(date_trunc('month', t.date), 'YYYY-MM') as month,
              count(distinct t.id)::int as tournaments,
              count(*) filter (where ${PLAYED})::int as matches,
              count(*) filter (where ${MATCH_WON})::int as "matchWins"
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join matches m on m.entry_id = e.id
       where e.player_id = :playerId${scope}
       group by 1
       order by 1`,
      args
    )

    const rate = (wins: number, matches: number) =>
      matches > 0 ? Number(((wins / matches) * 100).toFixed(1)) : 0

    return {
      archetypes: (archetypes.rows as Record<string, unknown>[]).map((row) => ({
        leader: String(row.leader ?? ''),
        base: String(row.base ?? ''),
        aspect: row.aspect === null ? null : String(row.aspect),
        entries: Number(row.entries ?? 0),
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        winPercentage: rate(Number(row.matchWins ?? 0), Number(row.matches ?? 0)),
        best: row.best === null ? null : Number(row.best),
      })),
      matchups: (matchups.rows as Record<string, unknown>[]).map((row) => ({
        leader: String(row.leader ?? ''),
        base: String(row.base ?? ''),
        aspect: row.aspect === null ? null : String(row.aspect),
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        winPercentage: rate(Number(row.matchWins ?? 0), Number(row.matches ?? 0)),
      })),
      opponents: (opponents.rows as Record<string, unknown>[]).map((row) => ({
        id: Number(row.id),
        name: String(row.name ?? ''),
        profileImageUrl: (row.profileImageUrl as string | null) ?? null,
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        winPercentage: rate(Number(row.matchWins ?? 0), Number(row.matches ?? 0)),
      })),
      trend: (trend.rows as Record<string, unknown>[]).map((row) => ({
        month: String(row.month),
        tournaments: Number(row.tournaments ?? 0),
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        winPercentage: rate(Number(row.matchWins ?? 0), Number(row.matches ?? 0)),
      })),
    }
  }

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
              case when t.finished then e.rank end as placement,
              t.finished as finished,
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
       group by t.id, t.type, t.date, t.format, t.set, t.country, t.players, t.finished, e.id,
                e.rank,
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
        finished: Boolean(row.finished),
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

function nameIn(filters: ListFilter[]): string | null {
  const filter = filters.find(({ field, operator }) => field === 'name' && operator === 'contains')
  return typeof filter?.value === 'string' && filter.value !== '' ? filter.value : null
}

/** Nobody else's matches are read. The list filters by name as well; this only saves the work. */
const onlyPlayersNamed = (name: string): SqlScope => ({
  sql: ` and e.player_id in (select id from players where name ilike :playerName)`,
  bindings: { playerName: `%${name}%` },
})
