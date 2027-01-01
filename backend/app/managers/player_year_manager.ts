import { Exception } from '@adonisjs/core/exceptions'
import Player from '#models/player'
import { PALMARES_EVENT } from '#managers/meta_manager'
import { survivorOf } from '#managers/player_joins'
import SocialSources from '#managers/social/sources'
import responseCache from '#services/response_cache_service'
import transactionService from '#services/transaction_service'
import { playedSql } from '#constants/matches'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'

export type YearDeck = { leader: string; base: string; aspect: string }

export type PlayerYear = {
  year: number
  player: { id: number; name: string; profileImageUrl: string | null }
  events: number
  countries: number
  matchWins: number
  /** Titles and top 8s, from 16 players up; see PALMARES_EVENT. */
  titles: number
  top8: number
  /** Matches won one after the other, across events. */
  streak: number
  /** The finish that left the most people behind, for the size of its event. */
  best: YearFinish | null
  /** The one brought to the most events, with the picture of its leader. */
  deck: (YearDeck & { art: string | null; events: number }) | null
  /** The deck they beat the most. */
  beaten: (YearDeck & { wins: number }) | null
  /** Percentage of the year's players who did less than they did. */
  ahead: { events: number; matchWins: number }
}

export type YearFinish = {
  entryId: number
  rank: number
  players: number
  type: string
  country: string
  date: string
}

export type YearOverview = {
  year: number
  players: number
  events: number
  matches: number
  countries: number
}

/** The rank is null while the event is still being played. */
type FinishedOrNot = Omit<YearFinish, 'rank'> & { rank: number | null }

type YearEvent = FinishedOrNot & YearDeck & { counts: boolean; matchWins: number }

/** What everybody did in a year, each list from the least to the most. */
type YearField = { events: number[]; matchWins: number[] }

/**
 * A player's year, made to be shown to friends: what went well and nothing else. Nobody
 * shares their losses, and the names are real people's: not even the matches played are
 * told, because beside the ones won they say how many were lost.
 */
export default class PlayerYearManager {
  /** Throws a 404 on a year in which they played nothing. */
  async read(asked: number, year: number): Promise<PlayerYear> {
    const id = await survivorOf(asked)
    const player = await Player.query()
      .useTransaction(transactionService.getTransaction())
      .where('id', id)
      .firstOrFail()
    const events = await this.eventsOf(id, year)
    if (events.length === 0) throw nothingThatYear()

    const matchWins = sum(events.map((event) => event.matchWins))
    const field = await this.fieldOf(year)
    return {
      year,
      player: { id: player.id, name: player.name, profileImageUrl: player.profileImageUrl },
      events: events.length,
      countries: new Set(events.map((event) => event.country)).size,
      matchWins,
      titles: events.filter(({ counts, rank }) => counts && rank === 1).length,
      top8: events.filter(({ counts, rank }) => counts && rank !== null && rank <= 8).length,
      streak: longestStreak(await this.resultsOf(id, year)),
      best: bestFinish(events),
      deck: await this.favouriteDeck(events),
      beaten: await this.mostBeaten(id, year),
      ahead: {
        events: shareBelow(field.events, events.length),
        matchWins: shareBelow(field.matchWins, matchWins),
      },
    }
  }

  async overview(year: number): Promise<YearOverview> {
    const [row] = await this.rows<Omit<YearOverview, 'year'>>(
      `select count(distinct e.player_id)::int as players,
              count(distinct t.id)::int as events,
              count(distinct t.country)::int as countries,
              (select count(*)::int
               from matches m
               join entries me on me.id = m.entry_id
               join tournaments mt on mt.id = me.tournament_id
               where m.original and ${playedSql('m')}
                 and extract(year from mt.date) = :year) as matches
       from tournaments t
       join entries e on e.tournament_id = t.id
       where extract(year from t.date) = :year`,
      { year }
    )
    if (row.events === 0) throw nothingThatYear()
    return { year, ...row }
  }

  private eventsOf(playerId: number, year: number): Promise<YearEvent[]> {
    return this.rows<YearEvent>(
      `select e.id as "entryId", case when t.finished then e.rank end as rank,
              t.players, t.type, t.country, to_char(t.date, 'YYYY-MM-DD') as date,
              (${PALMARES_EVENT}) as counts,
              ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect,
              count(m.id) filter (where m.winner = 'player')::int as "matchWins"
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       left join matches m on m.entry_id = e.id and m.opponent_entry_id is not null
       where e.player_id = :playerId and extract(year from t.date) = :year
       group by e.id, t.id, lc.id, bc.id
       order by t.date, e.id`,
      { playerId, year }
    )
  }

  /** Every match played, in order: a bye or an agreed draw neither adds to a streak nor ends it. */
  private async resultsOf(playerId: number, year: number): Promise<string[]> {
    const rows = await this.rows<{ winner: string }>(
      `select m.winner
       from matches m
       join entries e on e.id = m.entry_id
       join tournaments t on t.id = e.tournament_id
       where e.player_id = :playerId and extract(year from t.date) = :year
         and ${playedSql('m')}
       order by t.date, e.id, m.round_id`,
      { playerId, year }
    )
    return rows.map((row) => row.winner)
  }

  private async mostBeaten(playerId: number, year: number): Promise<PlayerYear['beaten']> {
    const [deck] = await this.rows<YearDeck & { wins: number }>(
      `select ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect, count(*)::int as wins
       from matches m
       join entries mine on mine.id = m.entry_id
       join tournaments t on t.id = mine.tournament_id
       join entries e on e.id = m.opponent_entry_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where mine.player_id = :playerId and extract(year from t.date) = :year
         and m.winner = 'player' and ${LEADER} <> 'Unknown'
       group by 1, 2, 3
       having count(*) >= ${WINS_TO_TELL}
       order by wins desc, leader, base
       limit 1`,
      { playerId, year }
    )
    return deck ?? null
  }

  private async favouriteDeck(events: YearEvent[]): Promise<PlayerYear['deck']> {
    const brought = new Map<string, YearDeck & { events: number; matchWins: number }>()
    for (const { leader, base, aspect, matchWins } of events) {
      if (leader === 'Unknown') continue
      const key = `${leader}|${base}`
      const known = brought.get(key) ?? { leader, base, aspect, events: 0, matchWins: 0 }
      known.events += 1
      known.matchWins += matchWins
      brought.set(key, known)
    }

    const [favourite] = [...brought.values()].sort(
      (a, b) => b.events - a.events || b.matchWins - a.matchWins
    )
    if (!favourite) return null
    const { matchWins, ...deck } = favourite
    const art = await new SocialSources().leaderArt()
    return { ...deck, art: art.get(deck.leader) ?? null }
  }

  private fieldOf(year: number): Promise<YearField> {
    return responseCache.remember(`year:${year}`, () => this.readField(year))
  }

  private async readField(year: number): Promise<YearField> {
    const players = await this.rows<{ events: number; matchWins: number }>(
      `select count(distinct e.id)::int as events,
              count(m.id) filter (
                where m.winner = 'player' and m.opponent_entry_id is not null
              )::int as "matchWins"
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join matches m on m.entry_id = e.id
       where extract(year from t.date) = :year
       group by e.player_id`,
      { year }
    )
    return {
      events: ascending(players.map((player) => player.events)),
      matchWins: ascending(players.map((player) => player.matchWins)),
    }
  }

  private async rows<Row>(sql: string, bindings: Record<string, number>): Promise<Row[]> {
    const result = await transactionService.getTransaction().rawQuery(sql, bindings)
    return result.rows as Row[]
  }
}

const nothingThatYear = () =>
  new Exception('Nothing was played that year', { status: 404, code: 'E_EMPTY_YEAR' })

export function longestStreak(results: string[]): number {
  let longest = 0
  let current = 0
  for (const winner of results) {
    current = winner === 'player' ? current + 1 : 0
    longest = Math.max(longest, current)
  }
  return longest
}

/**
 * Fifth of nine hundred comes before first of eight. Null for whoever never left half the
 * room behind: "69th of 74" is not a best finish anybody wants to read.
 */
export function bestFinish(events: FinishedOrNot[]): YearFinish | null {
  let best: YearFinish | null = null
  let widest = HALF_THE_ROOM
  for (const { entryId, rank, players, type, country, date } of events) {
    if (rank === null || rank < 1) continue
    const room = players / rank
    if (room < widest || (best && room === widest)) continue
    best = { entryId, rank, players, type, country, date }
    widest = room
  }
  return best
}

/** Rounded down: "more than 99% of players" is never said of somebody who is not. */
export function shareBelow(everybody: number[], mine: number): number {
  const others = everybody.length - 1
  if (others < 1) return 0
  const below = everybody.filter((value) => value < mine).length
  return Math.floor((below / others) * 100)
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const ascending = (values: number[]) => values.sort((a, b) => a - b)

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
/** As many left behind as in front. */
const HALF_THE_ROOM = 2
/** Beaten once is not a habit. */
const WINS_TO_TELL = 2
