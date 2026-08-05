import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'

export type PlayerTournament = {
  id: number
  type: string
  date: unknown
  format: string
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

  /*
   * The list is a scouting table, so it carries the numbers you would actually
   * sort a field by: how much a player has played, how they did, their best
   * finish, what they play and when they were last seen. All of it as
   * subqueries on the player row - joining and grouping instead would multiply
   * the rows and need a distinct pass to undo.
   *
   * Everything hangs off entries now, so "tournaments played" is a count of
   * entries rather than a distinct count over matches.
   */
  protected preload(
    query: ModelQueryBuilderContract<typeof Player, Player>,
    context: QueryContext
  ) {
    super.preload(query, context)
    query.select('players.*').select(
      db.raw(
        `(select count(*) from entries e where e.player_id = players.id) as "tournamentCount"`
      ),
      db.raw(
        `(select count(*) from matches m
          join entries e on e.id = m.entry_id
          where e.player_id = players.id) as "matchCount"`
      ),
      db.raw(
        `(select coalesce(sum(m.wins), 0) from matches m
          join entries e on e.id = m.entry_id
          where e.player_id = players.id) as "gameWins"`
      ),
      db.raw(
        `(select coalesce(sum(m.wins + m.losses + m.draws), 0) from matches m
          join entries e on e.id = m.entry_id
          where e.player_id = players.id) as "gamePlayed"`
      ),
      db.raw(
        `(select count(*) from matches m
          join entries e on e.id = m.entry_id
          where e.player_id = players.id and m.winner = 'player') as "matchWins"`
      ),
      db.raw(
        `(select max(t.date)
          from entries e
          join tournaments t on t.id = e.tournament_id
          where e.player_id = players.id) as "lastSeen"`
      ),
      // Most played archetype: the pair the player brought to the most events.
      db.raw(
        `(select ${LEADER} || ' / ' || ${BASE}
          from entries e ${ARCHETYPE_JOIN}
          where e.player_id = players.id and ${LEADER} <> 'Unknown'
          group by 1
          order by count(*) desc
          limit 1) as "topArchetype"`
      )
    )
    return query
  }

  async getWithTournaments(id: number | string) {
    const player = await this.get(id)
    const trx = transactionService.getTransaction()

    // The placement comes off the entry itself now, rather than from matching
    // the player's name against a leaderboard JSON blob.
    const result = await trx.rawQuery(
      `select t.id as id,
              t.type as type,
              t.date as date,
              t.format as format,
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
       where e.player_id = :playerId
       group by t.id, t.type, t.date, t.format, t.country, t.players, e.id, e.rank,
                lc.id, lc.name, lc.subtitle, bc.id, bc.name, bc.rarity, bc.set, bc.aspects,
                e.leader_name, e.base_name
       order by t.date desc`,
      { playerId: player.id }
    )

    const tournaments: PlayerTournament[] = (result.rows as Record<string, unknown>[]).map(
      (row) => ({
        id: Number(row.id),
        type: String(row.type),
        date: row.date,
        format: String(row.format),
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
