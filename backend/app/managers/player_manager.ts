import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { atLeastRaw, search } from '#managers/filters'
import transactionService from '#services/transaction_service'
import type { LeaderboardEntry } from '#constants/tournaments'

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
  deckId: number | null
}

export default class PlayerManager extends ReadManager<typeof Player> {
  protected model = Player
  protected filters = [
    search<typeof Player>(['name']),
    atLeastRaw<typeof Player>(
      'minMatches',
      'select count(*) from matches where matches.player_id = players.id'
    ),
    atLeastRaw<typeof Player>(
      'minTournaments',
      `select count(distinct rounds.tournament_id)
       from matches join rounds on matches.round_id = rounds.id
       where matches.player_id = players.id`
    ),
  ]

  /*
   * The list is a scouting table, so it carries the numbers you would actually
   * sort a field by: how much a player has played, how they did, their best
   * finish, what they play and when they were last seen. All of it as
   * subqueries on the player row - joining and grouping instead would multiply
   * the rows and need a distinct pass to undo.
   */
  protected preload(
    query: ModelQueryBuilderContract<typeof Player, Player>,
    context: QueryContext
  ) {
    super.preload(query, context)
    query.select('players.*').select(
      db.raw(
        `(select count(distinct rounds.tournament_id)
          from matches
          join rounds on matches.round_id = rounds.id
          where matches.player_id = players.id) as "tournamentCount"`
      ),
      db.raw(`(select count(*) from matches where matches.player_id = players.id) as "matchCount"`),
      db.raw(
        `(select coalesce(sum(matches.wins), 0) from matches
          where matches.player_id = players.id) as "gameWins"`
      ),
      db.raw(
        `(select coalesce(sum(matches.wins + matches.losses + matches.draws), 0) from matches
          where matches.player_id = players.id) as "gamePlayed"`
      ),
      db.raw(
        `(select count(*) from matches
          where matches.player_id = players.id and matches.winner = 'player') as "matchWins"`
      ),
      db.raw(
        `(select max(tournaments.date)
          from matches
          join rounds on matches.round_id = rounds.id
          join tournaments on rounds.tournament_id = tournaments.id
          where matches.player_id = players.id) as "lastSeen"`
      ),
      // Most played archetype: the pair the player brought to the most events.
      db.raw(
        `(select matches.player_leader || ' / ' || matches.player_base
          from matches
          join rounds on matches.round_id = rounds.id
          where matches.player_id = players.id
            and matches.player_leader <> 'Unknown'
          group by matches.player_leader, matches.player_base
          order by count(distinct rounds.tournament_id) desc, count(*) desc
          limit 1) as "topArchetype"`
      )
    )
    return query
  }

  async getWithTournaments(id: number | string) {
    const player = await this.get(id)
    const trx = transactionService.getTransaction()

    const rows = await trx
      .query()
      .from('matches')
      .join('rounds', 'matches.round_id', 'rounds.id')
      .join('tournaments', 'rounds.tournament_id', 'tournaments.id')
      .where('matches.player_id', player.id)
      .groupBy(
        'tournaments.id',
        'tournaments.type',
        'tournaments.date',
        'tournaments.format',
        'tournaments.country',
        'tournaments.players',
        'tournaments.leaderboard'
      )
      .select(
        'tournaments.id as id',
        'tournaments.type as type',
        'tournaments.date as date',
        'tournaments.format as format',
        'tournaments.country as country',
        'tournaments.players as players',
        'tournaments.leaderboard as leaderboard'
      )
      .sum('matches.wins as wins')
      .sum('matches.losses as losses')
      .sum('matches.draws as draws')
      // One player brings one deck to one event, so any row's values describe it.
      .min('matches.player_leader as leader')
      .min('matches.player_base as base')
      .min('matches.player_deck_id as deckId')
      .orderBy('tournaments.date', 'desc')

    const tournaments: PlayerTournament[] = rows.map((row) => {
      const leaderboard = this.parseLeaderboard(row.leaderboard)
      const entry = leaderboard.find((e) => e.playerName === player.name)
      return {
        id: Number(row.id),
        type: row.type,
        date: row.date,
        format: row.format,
        country: row.country,
        players: Number(row.players),
        placement: entry ? entry.rank : null,
        wins: Number(row.wins ?? 0),
        losses: Number(row.losses ?? 0),
        draws: Number(row.draws ?? 0),
        leader: row.leader ?? null,
        base: row.base ?? null,
        deckId: row.deckId === null || row.deckId === undefined ? null : Number(row.deckId),
      }
    })

    const games = tournaments.reduce((sum, t) => sum + t.wins + t.losses + t.draws, 0)
    const wins = tournaments.reduce((sum, t) => sum + t.wins, 0)
    const placements = tournaments
      .map((t) => t.placement)
      .filter((rank): rank is number => rank !== null)

    return {
      id: player.id,
      name: player.name,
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

  private parseLeaderboard(value: unknown): LeaderboardEntry[] {
    if (Array.isArray(value)) return value as LeaderboardEntry[]
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    }
    return []
  }
}
