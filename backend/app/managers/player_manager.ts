import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import Player from '#models/player'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { search } from '#managers/filters'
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
}

export default class PlayerManager extends ReadManager<typeof Player> {
  protected model = Player
  protected filters = [search<typeof Player>(['name'])]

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
      }
    })

    return {
      id: player.id,
      name: player.name,
      tournaments,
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
