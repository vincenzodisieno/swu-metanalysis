import transactionService from '#services/transaction_service'
import { aYearBefore } from '#managers/social/words'
import type { MatchResult } from '#constants/matches'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import type { IsoDate } from '#constants/weeks'

/** Everybody who ended the rounds with that record, and how many of them made the top 8. */
export type RecordOdds = {
  rounds: number
  wins: number
  losses: number
  draws: number
  players: number
  through: number
}

/** Everybody whose first match ended that way, and how far they went. */
export type FirstRoundOdds = {
  result: MatchResult
  players: number
  through: number
  titles: number
}

export type MatchLengths = { decided: number; inThree: number }
export type Champions = { all: number; unbeaten: number }

/**
 * What a result is worth, read from a year of Premier events with a top 8. A set would be
 * too short: the rarest records come up a few times a month.
 */
export default class Odds {
  async byRecord(day: IsoDate): Promise<RecordOdds[]> {
    const result = await this.read(
      `with events as (
         select t.id, count(*)::int as rounds
         from tournaments t
         join rounds r on r.tournament_id = t.id and ${IS_SWISS}
         where ${WITH_TOP_8}
         group by t.id
       ), records as (
         select ev.rounds, e.rank,
                (count(*) filter (where m.winner = 'player'))::int as wins,
                (count(*) filter (where m.winner = 'opponent'))::int as losses,
                (count(*) filter (where m.winner = 'draw'))::int as draws
         from events ev
         join entries e on e.tournament_id = ev.id
         join matches m on m.entry_id = e.id
         join rounds r on r.id = m.round_id and ${IS_SWISS}
         group by ev.rounds, e.id
       )
       select rounds, wins, losses, draws, count(*)::int as players,
              (count(*) filter (where rank <= 8))::int as through
       from records
       -- Who dropped out has a record too, and it says nothing about the cut.
       where wins + losses + draws = rounds
       group by rounds, wins, losses, draws`,
      day
    )
    return result as RecordOdds[]
  }

  /** Byes out: nobody lost to one. */
  async byFirstRound(day: IsoDate): Promise<FirstRoundOdds[]> {
    const result = await this.read(
      `select case m.winner when 'player' then 'win' when 'opponent' then 'loss' else 'draw' end
                as result,
              count(*)::int as players,
              (count(*) filter (where e.rank <= 8))::int as through,
              (count(*) filter (where e.rank = 1))::int as titles
       from entries e
       join tournaments t on t.id = e.tournament_id
       join matches m on m.entry_id = e.id and m.opponent_entry_id is not null
       join rounds r on r.id = m.round_id and r.name = 'Round 1'
       where ${WITH_TOP_8}
       group by 1`,
      day
    )
    return result as FirstRoundOdds[]
  }

  async matchLengths(day: IsoDate): Promise<MatchLengths> {
    const [lengths] = await this.read(
      `select count(*)::int as decided,
              (count(*) filter (where least(m.wins, m.losses) = 1))::int as "inThree"
       from matches m
       join rounds r on r.id = m.round_id
       join tournaments t on t.id = r.tournament_id
       where m.original and m.opponent_entry_id is not null and greatest(m.wins, m.losses) = 2
         and ${WITH_TOP_8}`,
      day
    )
    return lengths as MatchLengths
  }

  async champions(day: IsoDate): Promise<Champions> {
    const [champions] = await this.read(
      `select count(*)::int as "all", (count(*) filter (where losses = 0))::int as unbeaten
       from (
         select e.id, count(*) filter (where m.winner = 'opponent') as losses
         from entries e
         join tournaments t on t.id = e.tournament_id
         join matches m on m.entry_id = e.id
         where e.rank = 1 and ${WITH_TOP_8}
         group by e.id
       ) roads`,
      day
    )
    return champions as Champions
  }

  private async read(sql: string, day: IsoDate): Promise<unknown[]> {
    const result = await transactionService
      .getTransaction()
      .rawQuery(sql, { from: aYearBefore(day), to: day, format: DEFAULT_FORMAT })
    return result.rows
  }
}

const IS_SWISS = `r.name like 'Round %'`

const WITH_TOP_8 = `t.finished and t.format = :format and t.cut_size = 8
  and t.date between :from and :to`
