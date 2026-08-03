import db from '@adonisjs/lucid/services/db'
import Match from '#models/match'
import transactionService from '#services/transaction_service'
import type { BaseArchetype } from '#constants/star_wars'

export type DeckScore = {
  leader: string
  base: BaseArchetype
  totalMatches: number
  rawWinPercentage: number
  winPercentage: number
  metaPercentage: number
  metaScore: number
  winScore: number
  totalScore: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const round2 = (value: number) => Number(value.toFixed(2))

const META_WEIGHT = 40
const WIN_WEIGHT = 60
const META_SHARE_CAP = 15
const WIN_BASELINE = 50
const WIN_SOFTNESS = 10
const PRIOR_WIN_RATE = 0.5

export default class MetaManager {
  async getDeckScores(): Promise<DeckScore[]> {
    const trx = transactionService.getTransaction()

    const rows = await Match.query({ client: trx })
      .join('rounds', 'matches.round_id', 'rounds.id')
      .whereNotNull('matches.player_id')
      .whereNot((builder) =>
        builder.where('matches.player_leader', 'Unknown').where('matches.player_base', 'Unknown')
      )
      .select('matches.player_leader as leader', 'matches.player_base as base')
      .select(
        db.raw(
          `count(distinct concat(rounds.tournament_id, '-', matches.player_id)) as "playCount"`
        )
      )
      .sum('matches.wins as totalWins')
      .sum('matches.losses as totalLosses')
      .sum('matches.draws as totalDraws')
      .groupBy('matches.player_leader', 'matches.player_base')

    const stats = rows.map((row) => {
      const extras = row.$extras
      const wins = Number(extras.totalWins ?? 0)
      const losses = Number(extras.totalLosses ?? 0)
      const draws = Number(extras.totalDraws ?? 0)
      return {
        leader: String(extras.leader),
        base: String(extras.base) as BaseArchetype,
        playCount: Number(extras.playCount ?? 0),
        wins,
        games: wins + losses + draws,
      }
    })

    const totalOccurrences = stats.reduce((sum, s) => sum + s.playCount, 0) || 1

    const established = stats.filter((s) => s.games > 30)
    const avgGames =
      established.length > 0
        ? established.reduce((sum, s) => sum + s.games, 0) / established.length
        : 0
    const priorGames = clamp(Math.round(avgGames * 0.5), 15, 100)
    const priorWins = priorGames * PRIOR_WIN_RATE

    const rated = stats.map((s) => {
      const rawWin = s.games > 0 ? (s.wins / s.games) * 100 : 0
      const smoothedWin = ((s.wins + priorWins) / (s.games + priorGames)) * 100
      const metaPct = (s.playCount / totalOccurrences) * 100
      return { ...s, rawWin, smoothedWin, metaPct }
    })

    const scored = rated.map((r) => {
      const cappedMeta = Math.min(r.metaPct, META_SHARE_CAP)
      const metaScore = (Math.log(cappedMeta + 1) / Math.log(META_SHARE_CAP + 1)) * META_WEIGHT

      const edge = r.smoothedWin - WIN_BASELINE
      const winScore = WIN_WEIGHT / (1 + Math.exp(-edge / WIN_SOFTNESS))

      return {
        leader: r.leader,
        base: r.base,
        totalMatches: r.games,
        rawWinPercentage: round2(r.rawWin),
        winPercentage: round2(r.smoothedWin),
        metaPercentage: round2(r.metaPct),
        metaScore: round2(metaScore),
        winScore: round2(winScore),
        totalScore: round2(metaScore + winScore),
      }
    })

    return scored.sort((a, b) => b.totalScore - a.totalScore)
  }
}
