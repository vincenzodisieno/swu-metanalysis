import { DateTime } from 'luxon'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import { mergeScopes, tournamentScope } from '#managers/sql_scope'
import MetaManager from '#managers/meta_manager'
import {
  isIsoDate,
  previousWeek,
  weekEnd,
  weekendOf,
  weekRange,
  weekStart,
  weekStartSql,
  type IsoDate,
} from '#constants/weeks'
import type { ListFilter } from '#constants/list_query'

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')

/*
 * The same expressions over the history's own aliases.
 *
 * Spelled by calling the helpers again rather than by rewriting the aliases in
 * the finished SQL: `lc.` appears inside those expressions in places a blind
 * replace would also hit, and a wrong alias in a CASE arm fails by returning
 * the wrong archetype rather than by failing.
 */
const H_LEADER = leaderLabelSql('hlc', 'he.leader_name')
const H_BASE = baseArchetypeSql('hbc', 'he.base_name')
const H_OPP_LEADER = leaderLabelSql('holc', 'hoe.leader_name')
const H_OPP_BASE = baseArchetypeSql('hobc', 'hoe.base_name')

const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`
const OPP_KNOWN = `not (${OPP_LEADER} = 'Unknown' and ${OPP_BASE} = 'Unknown')`

/**
 * A deck against itself is 50% by construction and cannot move.
 *
 * Left in, the mirror was reported as a shift whenever a weekend's handful of
 * them landed one way, and it arrived twice - the two sides of a mirror are the
 * same pair - which is also a duplicate key in a list keyed by that pair.
 */
const NOT_MIRROR = `not (${LEADER} = ${OPP_LEADER} and ${BASE} = ${OPP_BASE})`

/** How many archetypes the week's table carries before it stops being a summary. */
const ARCHETYPE_LIMIT = 12

/** The events named by name; the rest are in the count above them. */
const WINNER_LIMIT = 8

/** Cards nobody had registered before, most played first. */
const NEW_CARD_LIMIT = 10

/**
 * What a matchup needs before a move in it is reported.
 *
 * Both sides, and deliberately lopsided: four matches is enough to notice
 * something happened this week, but the figure it moved away from has to rest
 * on more than that or the "shift" is two samples of noise being subtracted.
 */
const SHIFT_MIN_MATCHES = 4
const SHIFT_MIN_HISTORY = 12
const SHIFT_LIMIT = 5

/** Three names is a headline; the weekend is not finished enough for a table. */
const PULSE_TOP = 3

export type WeeklyArchetype = {
  leader: string
  base: string
  aspect: string
  entries: number
  metaPercentage: number
  winPercentage: number
  matches: number
  /** The same figures a week earlier, or null where the deck was not played. */
  previousMetaPercentage: number | null
  metaDelta: number | null
  winDelta: number | null
  /** Nobody registered this pair the week before. */
  isNew: boolean
}

/**
 * How one archetype moved over the last weekend, for the page about it.
 *
 * Its own query rather than a row plucked out of the report: the report is a
 * summary and stops at the twelve most played, so every archetype below that -
 * which is most of them, and the ones whose movement is news - would have had
 * nothing to say.
 */
export type ArchetypeMovement = {
  week: IsoDate
  weekend: IsoDate
  entries: number
  metaPercentage: number
  /** Null where the deck was not registered at all the week before. */
  previousMetaPercentage: number | null
  metaDelta: number | null
}

/**
 * The weekend while it is still filling up.
 *
 * Deliberately not `getWeeklyReport`: that one is a page about a week that is
 * over and costs two passes over the archive plus the new cards and the matchup
 * shifts, none of which mean anything half way through a Sunday. This is the
 * handful of figures that do change while somebody is watching, cheap enough to
 * be asked for again every few minutes.
 */
export type WeekendPulse = {
  week: IsoDate
  weekend: IsoDate
  tournaments: number
  entries: number
  /** The same two a week earlier, read at the same point of the week. */
  previousTournaments: number
  previousEntries: number
  /** The largest events already closed, newest-heaviest first. */
  winners: WeeklyReport['winners']
  /** Provisional: a weekend half imported is not a metagame. */
  top: { leader: string; base: string; aspect: string; entries: number; metaPercentage: number }[]
}

export type WeeklyReport = {
  week: {
    start: IsoDate
    end: IsoDate
    /** The Saturday, which is what the week is called. */
    weekend: IsoDate
    previous: IsoDate
    /** Null on the newest week on record: there is nothing after it yet. */
    next: IsoDate | null
  }
  totals: {
    tournaments: number
    entries: number
    players: number
    matches: number
    /**
     * Distinct archetypes played, not the number of rows below.
     *
     * The list is capped at ARCHETYPE_LIMIT because a summary of a week is not
     * three hundred rows - but counting the rows and calling it "archetypes"
     * printed the cap itself, so the figure read 12 every week whatever
     * happened.
     */
    archetypes: number
  }
  previousTotals: { tournaments: number; entries: number }
  archetypes: WeeklyArchetype[]
  winners: {
    tournamentId: number
    date: IsoDate
    location: string
    type: string
    country: string
    players: number
    leader: string
    base: string
    aspect: string
    playerId: number
    playerName: string
  }[]
  newCards: { name: string; decks: number }[]
  matchupShifts: {
    leader: string
    base: string
    oppLeader: string
    oppBase: string
    matches: number
    winPercentage: number
    beforeWinPercentage: number
    delta: number
  }[]
}

const round2 = (value: number) => Math.round(value * 100) / 100

/** A draw is half a win, here as everywhere. */
const rate = (wins: number, draws: number, total: number) =>
  total > 0 ? (wins + draws / 2) / total : 0

/**
 * One week of tournaments, read as a story rather than as a table.
 *
 * The unit is the weekend because that is when the game is played; see
 * `#constants/weeks` for why the boundary is where it is. Everything here
 * answers to the same tournament filters as the rest of the site except the
 * date, which the week itself is.
 */
export default class WeeklyManager {
  /** The scope, with whatever date filter the reader had replaced by the week. */
  private scopeFor(filters: ListFilter[], from: IsoDate, to: IsoDate): ListFilter[] {
    return [
      ...filters.filter((filter) => filter.field !== 'date'),
      { field: 'date', operator: 'between', value: [from, to] },
    ]
  }

  /**
   * The weeks that have tournaments in them, newest first.
   *
   * Read off the events rather than generated from a calendar: a week with no
   * tournaments is not a quiet week to report on, it is a week that does not
   * exist, and an archive of empty pages is worse than a shorter archive.
   */
  async getWeeks(
    filters: ListFilter[] = []
  ): Promise<{ week: IsoDate; weekend: IsoDate; tournaments: number; entries: number }[]> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters.filter((filter) => filter.field !== 'date'))

    const result = await trx.rawQuery(
      `select ${weekStartSql('t.date')} as week,
              count(*)::int as tournaments,
              coalesce(sum(s.entries), 0)::int as entries
       from tournaments t
       join lateral (
         select count(*)::int as entries from entries e where e.tournament_id = t.id
       ) s on true
       where true${scope.sql}
       group by 1
       order by 1 desc`,
      scope.bindings
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      week: String(row.week),
      weekend: weekendOf(String(row.week)),
      tournaments: Number(row.tournaments ?? 0),
      entries: Number(row.entries ?? 0),
    }))
  }

  /** The newest week with anything in it, which is what the archive opens on. */
  async getLatestWeek(filters: ListFilter[] = []): Promise<IsoDate | null> {
    const weeks = await this.getWeeks(filters)
    return weeks[0]?.week ?? null
  }

  /**
   * One archetype's share, last weekend against the one before.
   *
   * Counted in entries over the entries of the same week, which is how meta
   * share is counted everywhere else - and read over the last *closed* weekend
   * on record rather than over a rolling fortnight, because "since last weekend"
   * is the sentence a player is holding in their head.
   */
  async getArchetypeMovement(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<ArchetypeMovement | null> {
    const trx = transactionService.getTransaction()

    const latest = await this.getLatestWeek(filters)
    if (!latest) return null

    const before = previousWeek(latest)
    const scope = tournamentScope(filters.filter((filter) => filter.field !== 'date'))

    const result = await trx.rawQuery(
      `select ${weekStartSql('t."date"')} as week,
              count(*) filter (where ${LEADER} = :leader and ${BASE} = :base)::int as own,
              count(*)::int as total
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where ${KNOWN} and t."date" between :from and :to${scope.sql}
       group by 1`,
      { leader, base, from: before, to: weekEnd(latest), ...scope.bindings }
    )

    const byWeek = new Map<string, { own: number; total: number }>()
    for (const row of result.rows as Record<string, unknown>[]) {
      byWeek.set(String(row.week), { own: Number(row.own ?? 0), total: Number(row.total ?? 0) })
    }

    const now = byWeek.get(latest)
    if (!now || now.total === 0 || now.own === 0) return null

    const share = round2((now.own / now.total) * 100)
    const was = byWeek.get(before)
    // Absent is not zero: a week nobody played in says nothing about the deck,
    // while a week the deck was absent from says it was absent.
    const previousShare =
      was && was.total > 0 ? round2((was.own / was.total) * 100) : was ? 0 : null

    return {
      week: latest,
      weekend: weekendOf(latest),
      entries: now.own,
      metaPercentage: share,
      previousMetaPercentage: previousShare,
      metaDelta: previousShare === null ? null : round2(share - previousShare),
    }
  }

  /**
   * The weekend as it stands right now.
   *
   * The previous week is cut at the same point of its own week rather than
   * taken whole: compared against a finished weekend, a Saturday afternoon
   * always reads as a collapse in attendance, which is an artefact of the clock
   * and not a fact about the game.
   */
  async getWeekendPulse(week: IsoDate, filters: ListFilter[] = []): Promise<WeekendPulse> {
    if (!isIsoDate(week)) throw new Error(`Not a day: ${week}`)

    const start = weekStart(week)
    const range = weekRange(start)
    const beforeStart = previousWeek(start)

    // How far into the week we are, so the week before is read to the same day.
    const today = DateTime.now().toISODate() as string
    const reached = today < range.to ? today : range.to
    const days = Math.max(
      0,
      Math.round(
        (Date.parse(`${reached}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000
      )
    )
    const beforeTo = DateTime.fromISO(beforeStart).plus({ days }).toISODate() as string

    const [totals, previousTotals, winners, scores] = await Promise.all([
      this.totalsFor(filters, range.from, reached),
      this.totalsFor(filters, beforeStart, beforeTo),
      this.winnersIn(filters, range.from, reached),
      new MetaManager().getDeckScores(this.scopeFor(filters, range.from, reached)),
    ])

    const top = scores
      .slice()
      .sort((a, b) => b.metaPercentage - a.metaPercentage)
      .slice(0, PULSE_TOP)
      .map((deck) => ({
        leader: deck.leader,
        base: deck.base,
        aspect: deck.aspect,
        entries: deck.entries,
        metaPercentage: deck.metaPercentage,
      }))

    return {
      week: start,
      weekend: weekendOf(start),
      tournaments: totals.tournaments,
      entries: totals.entries,
      previousTournaments: previousTotals.tournaments,
      previousEntries: previousTotals.entries,
      winners,
      top,
    }
  }

  async getWeeklyReport(week: IsoDate, filters: ListFilter[] = []): Promise<WeeklyReport> {
    if (!isIsoDate(week)) throw new Error(`Not a day: ${week}`)

    const start = weekStart(week)
    const range = weekRange(start)
    const before = weekRange(previousWeek(start))

    const meta = new MetaManager()

    /*
     * The archetypes come from getDeckScores rather than from a query written
     * here, and that is the point: the week's table is the same table the
     * standings show, over seven days. A second implementation would have been
     * a second answer to "how good was this deck", differing by whatever the
     * two forgot to keep in step.
     */
    const [current, previous, totals, previousTotals, winners, newCards, matchupShifts, weeks] =
      await Promise.all([
        meta.getDeckScores(this.scopeFor(filters, range.from, range.to)),
        meta.getDeckScores(this.scopeFor(filters, before.from, before.to)),
        this.totalsFor(filters, range.from, range.to),
        this.totalsFor(filters, before.from, before.to),
        this.winnersIn(filters, range.from, range.to),
        this.newCardsIn(filters, range.from, range.to),
        this.shiftsIn(filters, range.from, range.to),
        this.getWeeks(filters),
      ])

    const earlier = new Map(previous.map((deck) => [`${deck.leader}||${deck.base}`, deck]))

    const archetypes: WeeklyArchetype[] = current
      .slice()
      .sort((a, b) => b.metaPercentage - a.metaPercentage)
      .slice(0, ARCHETYPE_LIMIT)
      .map((deck) => {
        const was = earlier.get(`${deck.leader}||${deck.base}`) ?? null
        return {
          leader: deck.leader,
          base: deck.base,
          aspect: deck.aspect,
          entries: deck.entries,
          metaPercentage: deck.metaPercentage,
          winPercentage: deck.winPercentage,
          matches: deck.totalMatches,
          previousMetaPercentage: was?.metaPercentage ?? null,
          metaDelta: was ? round2(deck.metaPercentage - was.metaPercentage) : null,
          winDelta: was ? round2(deck.winPercentage - was.winPercentage) : null,
          isNew: !was,
        }
      })

    // The week after the newest one on record does not exist yet, which is not
    // the same as existing and being empty.
    const index = weeks.findIndex((entry) => entry.week === start)
    const next = index > 0 ? weeks[index - 1].week : null

    return {
      week: {
        start,
        end: weekEnd(start),
        weekend: weekendOf(start),
        previous: previousWeek(start),
        next,
      },
      totals: { ...totals, archetypes: current.length },
      previousTotals: { tournaments: previousTotals.tournaments, entries: previousTotals.entries },
      archetypes,
      winners,
      newCards,
      matchupShifts,
    }
  }

  private async totalsFor(
    filters: ListFilter[],
    from: IsoDate,
    to: IsoDate
  ): Promise<{ tournaments: number; entries: number; players: number; matches: number }> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(this.scopeFor(filters, from, to))

    const result = await trx.rawQuery(
      `select count(*)::int as tournaments,
              coalesce(sum(t.players), 0)::int as players,
              coalesce(sum(s.entries), 0)::int as entries,
              coalesce(sum(mm.matches), 0)::int as matches
       from tournaments t
       join lateral (
         select count(*)::int as entries from entries e where e.tournament_id = t.id
       ) s on true
       join lateral (
         select count(*)::int as matches
         from matches m
         join rounds r on r.id = m.round_id
         where r.tournament_id = t.id and m.original and m.opponent_entry_id is not null
       ) mm on true
       where true${scope.sql}`,
      scope.bindings
    )

    const row = (result.rows as Record<string, unknown>[])[0] ?? {}
    return {
      tournaments: Number(row.tournaments ?? 0),
      entries: Number(row.entries ?? 0),
      players: Number(row.players ?? 0),
      matches: Number(row.matches ?? 0),
    }
  }

  /** Whoever won, biggest event first: the week's headline is a person. */
  private async winnersIn(filters: ListFilter[], from: IsoDate, to: IsoDate) {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(this.scopeFor(filters, from, to))

    const result = await trx.rawQuery(
      `select t.id as "tournamentId",
              to_char(t.date, 'YYYY-MM-DD') as date,
              t.location, t.type, t.country, t.players,
              ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect,
              p.id as "playerId", p.name as "playerName"
       from entries e
       join tournaments t on t.id = e.tournament_id
       join players p on p.id = e.player_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where e.rank = 1 and t.finished${scope.sql}
       order by t.players desc, t.date asc
       limit ${WINNER_LIMIT}`,
      scope.bindings
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      tournamentId: Number(row.tournamentId),
      date: String(row.date),
      location: String(row.location),
      type: String(row.type),
      country: String(row.country),
      players: Number(row.players ?? 0),
      leader: String(row.leader),
      base: String(row.base),
      aspect: String(row.aspect ?? ''),
      playerId: Number(row.playerId),
      playerName: String(row.playerName),
    }))
  }

  /**
   * Cards nobody had registered before this week, in the same scope.
   *
   * Scoped on both sides on purpose: a card played in Eternal for months and
   * brought to Premier for the first time is new to the format being reported
   * on, and reporting it as new everywhere would be a different claim.
   *
   * The history is read once and set aside. Asked card by card, Postgres went through the
   * whole archive for each of them, and the page took 75 seconds in production.
   */
  private async newCardsIn(filters: ListFilter[], from: IsoDate, to: IsoDate) {
    const trx = transactionService.getTransaction()
    const week = tournamentScope(this.scopeFor(filters, from, to))
    // The same clauses against the history's own alias. Both are built from one
    // filter array, so the two bind maps hold the same names with the same
    // values and merge without fighting.
    const history = tournamentScope(
      filters.filter((filter) => filter.field !== 'date'),
      'ht'
    )
    const scope = mergeScopes(week, history)

    const result = await trx.rawQuery(
      `with week_cards as (
         select dc.name, count(distinct e.id)::int as decks
         from deck_cards dc
         join entries e on e.id = dc.entry_id
         join tournaments t on t.id = e.tournament_id
         where dc.zone = 'main'${week.sql}
         group by dc.name
       ),
       played_before as materialized (
         select distinct hdc.name
         from deck_cards hdc
         join entries he on he.id = hdc.entry_id
         join tournaments ht on ht.id = he.tournament_id
         where ht.date < :weekFrom${history.sql}
       )
       select w.name, w.decks
       from week_cards w
       where not exists (select 1 from played_before b where b.name = w.name)
       order by w.decks desc, w.name
       limit ${NEW_CARD_LIMIT}`,
      { ...scope.bindings, weekFrom: from }
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      name: String(row.name),
      decks: Number(row.decks ?? 0),
    }))
  }

  /**
   * The matchups that moved, against their own history rather than against 50%.
   *
   * A matchup at 60% is not news if it has always been at 60%. What is news is
   * the one that was even and is not any more, which is why the comparison is
   * with everything played before this week and not with the field average.
   */
  private async shiftsIn(filters: ListFilter[], from: IsoDate, to: IsoDate) {
    const trx = transactionService.getTransaction()
    const week = tournamentScope(this.scopeFor(filters, from, to))
    const history = tournamentScope(
      filters.filter((filter) => filter.field !== 'date'),
      'ht'
    )
    const scope = mergeScopes(week, history)

    const PAIR = `${LEADER} as leader, ${BASE} as base, ${OPP_LEADER} as "oppLeader", ${OPP_BASE} as "oppBase"`
    const HISTORY_PAIR = `${H_LEADER} as leader, ${H_BASE} as base, ${H_OPP_LEADER} as "oppLeader", ${H_OPP_BASE} as "oppBase"`

    const result = await trx.rawQuery(
      `with week as (
         select ${PAIR},
                count(*)::int as matches,
                count(*) filter (where m.winner = 'player')::int as wins,
                count(*) filter (where m.winner = 'draw')::int as draws
         from matches m
         join entries e on e.id = m.entry_id
         join tournaments t on t.id = e.tournament_id
         join entries oe on oe.id = m.opponent_entry_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         left join cards olc on olc.id = oe.leader_card_id
         left join cards obc on obc.id = oe.base_card_id
         where ${KNOWN} and ${OPP_KNOWN} and ${NOT_MIRROR}${week.sql}
         group by 1, 2, 3, 4
         having count(*) >= ${SHIFT_MIN_MATCHES}
       ),
       history as (
         select ${HISTORY_PAIR},
                count(*)::int as matches,
                count(*) filter (where hm.winner = 'player')::int as wins,
                count(*) filter (where hm.winner = 'draw')::int as draws
         from matches hm
         join entries he on he.id = hm.entry_id
         join tournaments ht on ht.id = he.tournament_id
         join entries hoe on hoe.id = hm.opponent_entry_id
         left join cards hlc on hlc.id = he.leader_card_id
         left join cards hbc on hbc.id = he.base_card_id
         left join cards holc on holc.id = hoe.leader_card_id
         left join cards hobc on hobc.id = hoe.base_card_id
         where ht.date < :weekFrom${history.sql}
         group by 1, 2, 3, 4
         having count(*) >= ${SHIFT_MIN_HISTORY}
       )
       select w.leader, w.base, w."oppLeader", w."oppBase",
              w.matches, w.wins, w.draws,
              h.matches as "beforeMatches", h.wins as "beforeWins", h.draws as "beforeDraws"
       from week w
       join history h
         on h.leader = w.leader and h.base = w.base
        and h."oppLeader" = w."oppLeader" and h."oppBase" = w."oppBase"`,
      { ...scope.bindings, weekFrom: from }
    )

    const rows = (result.rows as Record<string, unknown>[])
      .map((row) => {
        const winPercentage = round2(
          rate(Number(row.wins), Number(row.draws), Number(row.matches)) * 100
        )
        const beforeWinPercentage = round2(
          rate(Number(row.beforeWins), Number(row.beforeDraws), Number(row.beforeMatches)) * 100
        )
        return {
          leader: String(row.leader),
          base: String(row.base),
          oppLeader: String(row.oppLeader),
          oppBase: String(row.oppBase),
          matches: Number(row.matches),
          winPercentage,
          beforeWinPercentage,
          delta: round2(winPercentage - beforeWinPercentage),
        }
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))

    /*
     * One direction per pair.
     *
     * Every match is stored from both sides, so a matchup that moved moves in
     * both: "Vader beat Shin Hati 100% where he used to be even" and "Shin Hati
     * lost to Vader 0% where she used to be even" are one fact printed twice,
     * and next to each other they read as two. The steeper of the two is kept
     * because the rows are already ordered by how far they moved, and it is the
     * one whose sentence has a subject that did something.
     */
    const seen = new Set<string>()
    const once: typeof rows = []
    for (const row of rows) {
      const pair = [`${row.leader}||${row.base}`, `${row.oppLeader}||${row.oppBase}`]
        .sort()
        .join(' vs ')
      if (seen.has(pair)) continue
      seen.add(pair)
      once.push(row)
    }

    return once.slice(0, SHIFT_LIMIT)
  }
}
