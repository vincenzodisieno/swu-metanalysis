import Card from '#models/card'
import transactionService from '#services/transaction_service'
import { SET_IN_ORDER, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import type { MetaDimension } from '#constants/meta'
import type { ListFilter, SortDirection } from '#constants/list_query'
import {
  EXPLORE_DEFAULT_ROWS,
  EXPLORE_ROW_LIMIT,
  FINISH_BANDS,
  OPPONENT_DIMENSIONS,
  ORDERED_DIMENSIONS,
  SIZE_BANDS,
  type ExploreDimension,
  type ExploreMetric,
} from '#constants/explore'
import { wantedCards } from '#managers/card_scope'
import { entryScope, mergeScopes, tournamentScope, type SqlScope } from '#managers/sql_scope'
import {
  AT_CUT,
  CUT_ODDS,
  MADE_CUT,
  PALMARES_EVENT,
  cutRates,
  cutStrength,
  dimensionSql,
  shrink,
  shrinkage,
  shrunkInterval,
  type CutRecord,
} from '#managers/meta_manager'

export type ExploreQuestion = {
  rows: ExploreDimension
  columns?: ExploreDimension
  filters: ListFilter[]
  sort?: ExploreMetric
  direction?: SortDirection
  /** Rows with fewer matches than this are left out, and their share stays in the total. */
  minMatches?: number
  limit?: number
}

/** What a row or a column stands for. A deck has a leader and a base, a month only a label. */
export type ExploreGroup = {
  key: string
  label: string
  leader: string
  base: string
  aspect: string
  /** The player, organizer or card this is, for the groups with a page of their own. */
  id: number | null
}

export type ExploreFigures = {
  entries: number
  /** Percentage of the entries of the same column, or of everything without one. */
  share: number
  players: number
  tournaments: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Shrunk like every rate on the site. Null without a match. */
  winPercentage: number | null
  winInterval: [number, number] | null
  rawWinPercentage: number | null
  gameWinPercentage: number | null
  /** See CutRates.lift. Null per opponent: a cut is made against a room, not a deck. */
  conversionLift: number | null
  top8: number
  titles: number
}

export type ExploreRow = ExploreGroup & ExploreFigures & { cells: (ExploreFigures | null)[] }
export type ExploreColumn = ExploreGroup & ExploreFigures

export type ExploreReport = {
  rows: ExploreRow[]
  columns: ExploreColumn[]
  total: ExploreFigures
  /** How many rows matched, of which `rows` holds the first ones. */
  rowCount: number
}

type Tally = {
  row: ExploreGroup | null
  column: ExploreGroup | null
  entries: number
  players: number
  tournaments: number
  matches: number
  wins: number
  draws: number
  gameWins: number
  gameLosses: number
  gameDraws: number
  top8: number
  titles: number
  cut: CutRecord
}

/**
 * Any figure of the site, cut by any two of its dimensions.
 *
 * The fixed pages answer the questions everybody has; this one answers the others - my
 * record by month, a leader by country, which bases win in big rooms - on the same rows,
 * the same filters and the same corrections, so its numbers agree with theirs.
 */
export default class ExploreManager {
  async explore(question: ExploreQuestion): Promise<ExploreReport> {
    const tallies = await this.tally(question)
    const byOpponent = asksAboutOpponents(question)

    const total = tallies.find((tally) => !tally.row && !tally.column) ?? EMPTY_TALLY
    const wholeOf = () => total.entries

    const rowTallies = tallies.filter((tally) => tally.row && !tally.column)
    const matching = figuresOf(rowTallies, wholeOf, byOpponent).filter(
      ({ tally }) => tally.matches >= (question.minMatches ?? 0)
    )
    const shown = rowsToShow(matching, question)

    const columnTallies = tallies.filter((tally) => tally.column && !tally.row)
    const columns = question.columns ? columnsToShow(columnTallies, question.columns) : []

    const rows = withCells(shown, tallies, columns, byOpponent)
    if (question.rows === 'card') await this.nameCards(rows)

    return {
      rows,
      columns: figuresOf(columns, wholeOf, byOpponent).map(({ tally, figures }) => ({
        ...tally.column!,
        ...figures,
      })),
      total: figuresOf([total], wholeOf, byOpponent)[0].figures,
      rowCount: matching.length,
    }
  }

  /**
   * Every cell, with the totals along each side and overall.
   *
   * A list plays dozens of cards, so the matches of the card rows add up to dozens of
   * times those played: their totals are counted apart, over the lists that have cards.
   */
  private async tally(question: ExploreQuestion): Promise<Tally[]> {
    const { rows, columns, filters } = question
    if (rows !== 'card') return this.count({ rows, columns }, filters)

    const [cards, totals] = await Promise.all([
      this.count({ rows, columns }, filters),
      this.count({ columns }, filters, { withListOnly: true }),
    ])
    return [...cards.filter((tally) => tally.row), ...totals]
  }

  /**
   * One statement for all of it.
   *
   * Matches are summed per entry before anything is grouped, so an entry is counted once
   * however many it played; with an opponent on an axis they are summed per entry and
   * opponent instead, and an entry belongs to every opponent it met.
   */
  private async count(
    axes: { rows?: ExploreDimension; columns?: ExploreDimension },
    filters: ListFilter[],
    options: { withListOnly?: boolean } = {}
  ): Promise<Tally[]> {
    const sides: Axis[] = []
    if (axes.rows) sides.push({ side: 'r', dimension: axes.rows })
    if (axes.columns) sides.push({ side: 'c', dimension: axes.columns })

    const scope = scopeOf(filters)
    const opponents = opponentScope(filters)
    const meetsOpponents = opponents.sql !== '' || sides.some(isOpponentAxis)

    const deckColumns = sides.filter(isDeckAxis).flatMap(columnsOf)
    const gameColumns = sides.filter(isOpponentAxis).flatMap(columnsOf)
    const cardColumns = sides.filter(isCardAxis).flatMap(columnsOf)

    // An entry is on several rows of this join only when it is split by opponent; counting
    // distinct ones everywhere made the questions about cards three times slower.
    const lists = sides.some(isOpponentAxis) ? 'distinct d.id' : '*'

    const groups = sides.map(({ side }) => ({
      side,
      columns: PARTS.map((part) => `${side}_${part}`),
    }))
    const selected = groups.flatMap(({ side, columns }) => [
      ...columns,
      `grouping(${side}_label) as ${side}_over`,
    ])

    const result = await transactionService.getTransaction().rawQuery(
      `with decks as materialized (
         select ${[
           'e.id',
           'e.player_id',
           'e.tournament_id',
           'e.rank',
           `(${PALMARES_EVENT}) as counts`,
           `${AT_CUT} as at_cut`,
           `${MADE_CUT} as made_cut`,
           `${CUT_ODDS} as odds`,
           ...deckColumns,
         ].join(', ')}
         from entries e
         join tournaments t on t.id = e.tournament_id
         join players p on p.id = e.player_id
         left join organizers o on o.id = t.organizer_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')
           ${options.withListOnly ? `and ${HAS_LIST}` : ''}${scope.sql}
       ),
       games as (
         select ${['m.entry_id', ...gameColumns].join(', ')},
                count(*) filter (where ${PLAYED}) as matches,
                count(*) filter (where ${PLAYED} and m.winner = 'player') as wins,
                count(*) filter (where ${PLAYED} and m.winner = 'draw') as draws,
                sum(m.wins) filter (where ${PLAYED}) as game_wins,
                sum(m.losses) filter (where ${PLAYED}) as game_losses,
                sum(m.draws) filter (where ${PLAYED}) as game_draws
         from decks d
         join matches m on m.entry_id = d.id
         ${meetsOpponents ? JOIN_OPPONENT : ''}
         where true${opponents.sql}
         group by ${['m.entry_id', ...gameColumns.map((_, index) => index + 2)].join(', ')}
       )
       select ${selected.length > 0 ? `${selected.join(', ')},` : ''}
              count(${lists})::int as entries,
              count(distinct d.player_id)::int as players,
              count(distinct d.tournament_id)::int as tournaments,
              coalesce(sum(matches), 0)::int as matches,
              coalesce(sum(wins), 0)::int as wins,
              coalesce(sum(draws), 0)::int as draws,
              coalesce(sum(game_wins), 0)::int as "gameWins",
              coalesce(sum(game_losses), 0)::int as "gameLosses",
              coalesce(sum(game_draws), 0)::int as "gameDraws",
              count(${lists}) filter (where counts and d.rank <= 8)::int as top8,
              count(${lists}) filter (where counts and d.rank = 1)::int as titles,
              count(*) filter (where at_cut)::int as "cutEntries",
              count(*) filter (where at_cut and made_cut)::int as "cutMade",
              coalesce(sum(odds) filter (where at_cut), 0)::float8 as "cutExpected"
       from decks d
       join games g on g.entry_id = d.id
       ${cardColumns.length > 0 ? playedCards(cardColumns) : ''}
       group by grouping sets (${groupingSets(groups.map((group) => group.columns.join(', ')))})`,
      { ...scope.bindings, ...opponents.bindings }
    )

    return (result.rows as Record<string, unknown>[]).map(readTally)
  }

  /** The names of the cards on screen, which the statement grouped by id alone. */
  private async nameCards(rows: ExploreRow[]) {
    if (rows.length === 0) return
    const cards = await Card.query({ client: transactionService.getTransaction() })
      .select('id', 'name', 'subtitle')
      .whereIn(
        'id',
        rows.map((row) => row.id ?? 0)
      )
    const names = new Map(
      cards.map((card) => [card.id, card.subtitle ? `${card.name}, ${card.subtitle}` : card.name])
    )
    for (const row of rows) row.label = names.get(row.id ?? 0) ?? ''
  }
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')

/** Not a bye. A list that only had a bye is still a list, here as in the standings. */
const PLAYED = 'm.opponent_entry_id is not null'

const JOIN_OPPONENT = `join entries oe on oe.id = m.opponent_entry_id
         left join cards olc on olc.id = oe.leader_card_id
         left join cards obc on obc.id = oe.base_card_id`

const HAS_LIST = `exists (select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main')`

/**
 * The cards of each list, every printing of one counted as the same card.
 *
 * Distinct, or a card listed on two lines would count its deck's matches twice.
 */
const playedCards = (columns: string[]) => `join (
         select distinct dc.entry_id, ${columns.join(', ')}
         from decks d
         join deck_cards dc on dc.entry_id = d.id and dc.zone = 'main'
         join (select id, min(id) over (partition by key) as first_id from cards) c
           on c.id = dc.card_id
       ) played on played.entry_id = d.id`

type Side = 'r' | 'c'
type Axis = { side: Side; dimension: ExploreDimension }

/** Where an axis is read: on the match, on the list, or - all the others - on the entry. */
const isOpponentAxis = ({ dimension }: Axis) => OPPONENT_DIMENSIONS.includes(dimension)
const isCardAxis = ({ dimension }: Axis) => dimension === 'card'
const isDeckAxis = (axis: Axis) => !isOpponentAxis(axis) && !isCardAxis(axis)

const asksAboutOpponents = ({ rows, columns }: ExploreQuestion) =>
  OPPONENT_DIMENSIONS.includes(rows) ||
  (columns !== undefined && OPPONENT_DIMENSIONS.includes(columns))

/** Each axis alone, both together, and everything. */
function groupingSets(axes: string[]): string {
  const sets = ['()', ...axes.map((columns) => `(${columns})`)]
  if (axes.length === 2) sets.push(`(${axes.join(', ')})`)
  return sets.join(', ')
}

const PARTS = ['leader', 'base', 'aspect', 'label', 'id'] as const
type GroupSql = Record<(typeof PARTS)[number], string>

function columnsOf({ side, dimension }: Axis): string[] {
  const group = groupSql(dimension)
  return PARTS.map((part) => `${group[part]} as ${side}_${part}`)
}

const labelled = (label: string, id = '0'): GroupSql => ({
  leader: `''::text`,
  base: `''::text`,
  aspect: `''::text`,
  label,
  id,
})

/** What each dimension groups by. The deck axes are the meta page's own. */
function groupSql(dimension: ExploreDimension): GroupSql {
  switch (dimension) {
    case 'deck':
      return deckAxis('leaderBase', 'player')
    case 'leader':
      return deckAxis('leader', 'player')
    case 'base':
      return deckAxis('base', 'player')
    case 'aspect':
      return deckAxis('aspect', 'player')
    case 'leaderAspects':
      return deckAxis('leaderAspects', 'player')
    case 'card':
      return labelled(`''::text`, 'c.first_id')
    case 'opponent':
      return deckAxis('leaderBase', 'opponent')
    case 'opponentLeader':
      return deckAxis('leader', 'opponent')
    case 'player':
      return labelled('p.name', 'p.id')
    case 'set':
      return labelled('t.set')
    case 'format':
      return labelled('t.format')
    case 'country':
      return labelled('t.country')
    case 'organizer':
      return labelled(`coalesce(o.name, '')`, 'coalesce(o.id, 0)')
    case 'type':
      return labelled('t.type')
    case 'month':
      return labelled(`to_char(t.date, 'YYYY-MM')`)
    case 'week':
      return labelled(`to_char(date_trunc('week', t.date), 'YYYY-MM-DD')`)
    case 'size':
      return labelled(bandSql('t.players', SIZE_BANDS))
    case 'finish':
      // Mid-event a rank is the round in progress, not a finish.
      return labelled(
        `case when t.finished and e.rank is not null then ${bandSql('e.rank', FINISH_BANDS)} else '' end`
      )
  }
}

function deckAxis(dimension: MetaDimension, side: 'player' | 'opponent'): GroupSql {
  const group = dimensionSql(dimension, side)
  const text = (sql: string) => `(${sql})::text`
  return {
    ...labelled(`''::text`),
    leader: text(group.leader),
    base: text(group.base),
    aspect: text(group.aspect),
  }
}

/** The band's upper end as its name, padded so that text order is numeric order. */
function bandSql(column: string, bands: readonly number[]): string {
  const cases = bands.map(
    (end) => `when ${column} <= ${end} then '${String(end).padStart(4, '0')}'`
  )
  return `(case ${cases.join(' ')} else '9999' end)`
}

/** The filter bar's scope, the placement cut, and what the deck itself has to be. */
function scopeOf(filters: ListFilter[]): SqlScope {
  return mergeScopes(tournamentScope(filters), entryScope(filters), deckScope(filters))
}

function deckScope(filters: ListFilter[]): SqlScope {
  const clauses: string[] = []
  const bindings: SqlScope['bindings'] = {}
  const add = (sql: string, value: string | number) => {
    const name = `deck_${clauses.length}`
    bindings[name] = value
    clauses.push(sql.replace('?', `:${name}`))
  }

  for (const filter of filters) {
    const text = Array.isArray(filter.value) ? '' : String(filter.value)
    if (filter.field === 'leaderLabel' && text) add(`${LEADER} = ?`, text)
    if (filter.field === 'baseArchetype' && text) add(`${BASE} = ?`, text)
    if (filter.field === 'playerName' && text) add('p.name = ?', text)
    if (filter.field === 'withCard') {
      for (const card of wantedCards(filter, 'e')) add(card.plays, card.binding)
    }
    if (filter.field === 'withoutCard') {
      for (const card of wantedCards(filter, 'e')) add(`not ${card.plays}`, card.binding)
    }
  }
  return { sql: clauses.map((clause) => ` and ${clause}`).join(''), bindings }
}

/** Narrows the matches, not the decks: a deck's record against one opponent. */
function opponentScope(filters: ListFilter[]): SqlScope {
  const clauses: string[] = []
  const bindings: SqlScope['bindings'] = {}
  for (const filter of filters) {
    if (Array.isArray(filter.value) || !filter.value) continue
    if (filter.field === 'oppLeader') {
      clauses.push(` and ${OPP_LEADER} = :opp_leader`)
      bindings.opp_leader = String(filter.value)
    }
    if (filter.field === 'oppBase') {
      clauses.push(` and ${OPP_BASE} = :opp_base`)
      bindings.opp_base = String(filter.value)
    }
  }
  return { sql: clauses.join(''), bindings }
}

function readTally(record: Record<string, unknown>): Tally {
  return {
    row: readGroup(record, 'r'),
    column: readGroup(record, 'c'),
    entries: Number(record.entries),
    players: Number(record.players),
    tournaments: Number(record.tournaments),
    matches: Number(record.matches),
    wins: Number(record.wins),
    draws: Number(record.draws),
    gameWins: Number(record.gameWins),
    gameLosses: Number(record.gameLosses),
    gameDraws: Number(record.gameDraws),
    top8: Number(record.top8),
    titles: Number(record.titles),
    cut: {
      entries: Number(record.cutEntries),
      made: Number(record.cutMade),
      expected: Number(record.cutExpected),
    },
  }
}

/** Null where this row of the answer sums over that side, or the question had none. */
function readGroup(record: Record<string, unknown>, side: Side): ExploreGroup | null {
  if (Number(record[`${side}_over`] ?? 1) !== 0) return null
  const text = (part: (typeof PARTS)[number]) => String(record[`${side}_${part}`] ?? '')
  const leader = text('leader')
  const base = text('base')
  const id = Number(text('id'))
  return {
    key: [leader, base, text('label'), id].join('|'),
    label: text('label') || [leader, base].filter(Boolean).join(' · '),
    leader,
    base,
    aspect: text('aspect'),
    id: id > 0 ? id : null,
  }
}

const EMPTY_TALLY: Tally = {
  row: null,
  column: null,
  entries: 0,
  players: 0,
  tournaments: 0,
  matches: 0,
  wins: 0,
  draws: 0,
  gameWins: 0,
  gameLosses: 0,
  gameDraws: 0,
  top8: 0,
  titles: 0,
  cut: { entries: 0, made: 0, expected: 0 },
}

type Rated = { tally: Tally; figures: ExploreFigures }

const successes = (tally: Tally) => tally.wins + tally.draws / 2
const percent = (part: number, whole: number) => Number(((part / whole) * 100).toFixed(2))

/**
 * Turns counts into the site's figures, each group read against the others beside it.
 *
 * `expected` is what a group's win rate is pulled toward when it differs from the common
 * mean: a cell is read against its own row, or every strong deck's thin months would be
 * dragged down to fifty.
 */
function figuresOf(
  tallies: Tally[],
  entriesOf: (tally: Tally) => number,
  byOpponent: boolean,
  expected?: (tally: Tally) => number | undefined
): Rated[] {
  const prior = shrinkage(
    tallies.map((tally) => ({
      successes: successes(tally),
      trials: tally.matches,
      expected: expected?.(tally),
    }))
  )
  const cutPull = cutStrength(tallies.map((tally) => tally.cut))

  return tallies.map((tally) => {
    const own = { mean: expected?.(tally) ?? prior.mean, strength: prior.strength }
    const games = tally.gameWins + tally.gameLosses + tally.gameDraws
    const played = tally.matches > 0
    const whole = entriesOf(tally)
    const lift = byOpponent ? null : (cutRates(tally.cut, cutPull)?.lift ?? null)
    return {
      tally,
      figures: {
        entries: tally.entries,
        share: whole > 0 ? percent(tally.entries, whole) : 0,
        players: tally.players,
        tournaments: tally.tournaments,
        matches: tally.matches,
        wins: tally.wins,
        losses: tally.matches - tally.wins - tally.draws,
        draws: tally.draws,
        winPercentage: played ? percent(shrink(successes(tally), tally.matches, own), 1) : null,
        winInterval: played ? shrunkInterval(successes(tally), tally.matches, own) : null,
        rawWinPercentage: played ? percent(successes(tally), tally.matches) : null,
        gameWinPercentage: games > 0 ? percent(tally.gameWins + tally.gameDraws / 2, games) : null,
        conversionLift: lift === null ? null : Number(lift.toFixed(2)),
        top8: tally.top8,
        titles: tally.titles,
      },
    }
  })
}

/** The ones the reader asked to see first, or in their own order where they have one. */
function rowsToShow(rows: Rated[], question: ExploreQuestion): Rated[] {
  const limit = Math.min(question.limit ?? EXPLORE_DEFAULT_ROWS, EXPLORE_ROW_LIMIT)
  if (!question.sort && ORDERED_DIMENSIONS.includes(question.rows)) {
    // The latest ones when there are too many, still read from the oldest.
    const inOrder = byPosition(question.rows)
    return rows.sort((a, b) => inOrder(a.tally.row!, b.tally.row!)).slice(-limit)
  }

  const metric = question.sort ?? 'entries'
  const sign = question.direction === 'asc' ? 1 : -1
  return rows
    .sort((a, b) => {
      const [first, second] = [a.figures[metric], b.figures[metric]]
      // A figure nobody has goes last whichever way the column points.
      if (first === null || second === null) return Number(first === null) - Number(second === null)
      return sign * (first - second) || b.tally.entries - a.tally.entries
    })
    .slice(0, limit)
}

/** Each kept row with its cells, in the order of the columns; a hole where nobody was. */
function withCells(
  rows: Rated[],
  tallies: Tally[],
  columns: Tally[],
  byOpponent: boolean
): ExploreRow[] {
  const columnEntries = new Map(columns.map((tally) => [tally.column!.key, tally.entries]))
  const rowRates = new Map(
    rows.map(({ tally }) => [
      tally.row!.key,
      tally.matches > 0 ? successes(tally) / tally.matches : undefined,
    ])
  )

  const cellTallies = tallies.filter(
    (tally) =>
      tally.row &&
      tally.column &&
      rowRates.has(tally.row.key) &&
      columnEntries.has(tally.column.key)
  )
  const cells = new Map(
    figuresOf(
      cellTallies,
      (tally) => columnEntries.get(tally.column!.key) ?? 0,
      byOpponent,
      (tally) => rowRates.get(tally.row!.key)
    ).map(({ tally, figures }) => [`${tally.row!.key}\n${tally.column!.key}`, figures])
  )

  return rows.map(({ tally, figures }) => ({
    ...tally.row!,
    ...figures,
    cells: columns.map((column) => cells.get(`${tally.row!.key}\n${column.column!.key}`) ?? null),
  }))
}

/** Months and weeks are read along the page, decks only as far as the eye can compare. */
const MOST_COLUMNS = { ordered: 26, unordered: 16 }

function columnsToShow(columns: Tally[], dimension: ExploreDimension): Tally[] {
  if (!ORDERED_DIMENSIONS.includes(dimension)) {
    return columns.sort((a, b) => b.entries - a.entries).slice(0, MOST_COLUMNS.unordered)
  }
  const inOrder = byPosition(dimension)
  return columns.sort((a, b) => inOrder(a.column!, b.column!)).slice(-MOST_COLUMNS.ordered)
}

/** Sets go by release, which their codes do not say; the others sort as text. */
function byPosition(dimension: ExploreDimension) {
  const releases: readonly string[] = dimension === 'set' ? SET_IN_ORDER : []
  return (a: ExploreGroup, b: ExploreGroup) =>
    releases.indexOf(a.label) - releases.indexOf(b.label) || a.label.localeCompare(b.label)
}
