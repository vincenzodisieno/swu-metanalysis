import { archetypeKey, matchupExpectation, Z95, type PairRecord } from '#managers/meta_manager'
import {
  candidatesOf,
  fieldDeck,
  readField,
  type FieldCandidate,
  type FieldSpec,
  type ReadField,
} from '#managers/field_manager'
import type { KarabastRecord } from '#constants/karabast'
import type { ListFilter } from '#constants/list_query'

export type PracticeOpponent = {
  leader: string
  base: string
  aspect: string
  label: string
  /** Its share of the expected field; zero for a deck outside it. */
  weight: number
  games: number
  wins: number
  losses: number
  draws: number
  /** The games an average deck wins against it, in percent; null when the scope has no rate for it. */
  averagePercentage: number | null
  /** Games won beyond what an average deck would have won from the same games. */
  edge: number | null
  /** A whole game or more short of an average deck: the matchups to practise. */
  behind: boolean
  /** The chosen deck against it at the scope's events, in matches; null with no deck or no meeting. */
  tournament: {
    matches: number
    wins: number
    losses: number
    draws: number
    expectedPercentage: number
  } | null
}

export type PracticeGap = {
  leader: string
  base: string
  aspect: string
  label: string
  weight: number
  /** Games its share of the field asks for out of the reader's. */
  expectedGames: number
  games: number
  averagePercentage: number | null
}

export type PracticeSummary = {
  games: number
  winPercentage: number
  /** What an average deck wins against the same opponents, game for game. */
  averagePercentage: number
  /** Win rate less that, in points, with its 95% interval. */
  margin: number
  marginInterval: [number, number]
}

export type PracticeReport = {
  games: number
  wins: number
  losses: number
  draws: number
  winPercentage: number
  /** Over the games against decks the scope has a rate for; null with none. */
  rated: PracticeSummary | null
  /** Games against decks the scope has no rate for, left out of `rated`. */
  unratedGames: number
  /** Share of the expected field met at least once. */
  coverage: number
  practice: PracticeGap[]
  opponents: PracticeOpponent[]
  /** The chosen deck as the field page reads it; null with none, or none in the scope. */
  deck: FieldCandidate | null
}

/**
 * A reader's own games with one deck - Karabast's export of them - read against
 * the field the prepare page builds.
 *
 * The games are played against whoever is online, not against the field, so
 * each result is measured against the opponent it came from: an average deck
 * wins against an opponent what that opponent loses at the scope's events. That
 * gives how far the deck, in this reader's hands, runs ahead of an average deck
 * over the same games, and the field's weights then say which decks the reader
 * has met too seldom to know.
 *
 * Nothing here is stored: the export is a running total, so the next one
 * replaces this one.
 */
export default class PracticeManager {
  async report(
    filters: ListFilter[],
    spec: FieldSpec | null,
    country: string | null,
    records: KarabastRecord[],
    deck: { leader: string; base: string } | null
  ): Promise<PracticeReport> {
    const field = await readField(filters, spec, country)
    const own = deck ? ownDeck(field, deck) : null
    const rows = records.map((record) => rateOpponent(record, field))
    const totals = totalsOf(records)

    return {
      ...totals,
      rated: ratedSummary(rows),
      unratedGames: rows
        .filter((row) => row.average === null)
        .reduce((sum, row) => sum + row.games, 0),
      coverage: round2(coverageOf(rows, field)),
      practice: practiceGaps(rows, field, totals.games),
      opponents: rows
        .map((row) => opponentView(row, field, own))
        .sort((a, b) => b.weight - a.weight || b.games - a.games),
      deck: own?.candidate ?? null,
    }
  }
}

type OwnDeck = { rate: number; candidate: FieldCandidate; pairs: Map<string, PairRecord> }

type RatedRow = {
  record: KarabastRecord
  key: string
  games: number
  /** An average deck's chance of a game against this opponent; null with no rate for it. */
  average: number | null
}

/** The chosen deck's own figures, when the scope has any; see FieldManager.deck. */
function ownDeck(field: ReadField, deck: { leader: string; base: string }): OwnDeck | null {
  const key = archetypeKey(deck.leader, deck.base)
  const rate = field.ownRate.get(key)
  if (rate === undefined) return null

  const own = field.scores.filter((score) => archetypeKey(score.leader, score.base) === key)
  const candidate = candidatesOf(own, field.model, field.ownRate, field.weights)[0]
  const pairs = new Map<string, PairRecord>()
  for (const pair of field.model.pairs) {
    if (pair.player === key) pairs.set(pair.opponent, pair)
  }
  return { rate, candidate, pairs }
}

function rateOpponent(record: KarabastRecord, field: ReadField): RatedRow {
  const key = archetypeKey(record.leader, record.base)
  return {
    record,
    key,
    games: record.wins + record.losses + record.draws,
    average: averageAgainst(field.ownRate.get(key)),
  }
}

/**
 * What an average deck takes from this opponent in one game. The opponent's rate
 * is over best-of-three matches and Karabast counts single games, which sit
 * closer to even - a deck that wins 54% of games wins 56% of matches - so the
 * rate is turned back into the game rate that would have produced it.
 */
function averageAgainst(opponentMatchRate: number | undefined): number | null {
  if (opponentMatchRate === undefined) return null
  return 1 - gameRateFor(opponentMatchRate)
}

function totalsOf(records: KarabastRecord[]) {
  let wins = 0
  let losses = 0
  let draws = 0
  for (const record of records) {
    wins += record.wins
    losses += record.losses
    draws += record.draws
  }
  const games = wins + losses + draws
  return {
    games,
    wins,
    losses,
    draws,
    winPercentage: games > 0 ? round2(((wins + draws / 2) / games) * 100) : 0,
  }
}

/**
 * The reader's rate against an average deck's over the same games. The interval
 * is computed with two wins and two losses added, so a perfect record over a
 * handful of games still shows how little it proves.
 */
function ratedSummary(rows: RatedRow[]): PracticeSummary | null {
  let games = 0
  let successes = 0
  let expected = 0
  for (const row of rows) {
    if (row.average === null) continue
    games += row.games
    successes += row.record.wins + row.record.draws / 2
    expected += row.games * row.average
  }
  if (games === 0) return null

  const rate = successes / games
  const average = expected / games
  const margin = rate - average
  const adjusted = (successes + 2) / (games + 4)
  const error = Z95 * Math.sqrt((adjusted * (1 - adjusted)) / (games + 4))
  return {
    games,
    winPercentage: round2(rate * 100),
    averagePercentage: round2(average * 100),
    margin: round2(margin * 100),
    marginInterval: [round2((margin - error) * 100), round2((margin + error) * 100)],
  }
}

function coverageOf(rows: RatedRow[], field: ReadField): number {
  let covered = 0
  for (const row of rows) {
    if (row.games > 0) covered += field.weights.get(row.key) ?? 0
  }
  return covered
}

/**
 * The decks of the field met less than half as often as their share of it asks
 * for. A deck one would expect to meet fewer than twice in these games is left
 * out: with one meeting expected, none happens more than a third of the time, so
 * not having met it says nothing.
 */
function practiceGaps(rows: RatedRow[], field: ReadField, totalGames: number): PracticeGap[] {
  const played = new Map(rows.map((row) => [row.key, row.games]))
  const gaps: PracticeGap[] = []
  for (const [key, weight] of field.weights) {
    const expectedGames = (weight / 100) * totalGames
    if (expectedGames < MIN_EXPECTED_GAMES) continue

    const games = played.get(key) ?? 0
    if (games >= expectedGames * PRACTICE_SHARE) continue

    const shown = fieldDeck(key, field)
    const average = averageAgainst(field.ownRate.get(key))
    gaps.push({
      leader: shown.leader,
      base: shown.base,
      aspect: shown.aspect,
      label: shown.label,
      weight: shown.weight,
      expectedGames: round1(expectedGames),
      games,
      averagePercentage: average === null ? null : round2(average * 100),
    })
  }
  return gaps.sort((a, b) => b.weight - a.weight)
}

function opponentView(row: RatedRow, field: ReadField, own: OwnDeck | null): PracticeOpponent {
  const { record } = row
  const shown = fieldDeck(row.key, field)
  const edge =
    row.average === null ? null : record.wins + record.draws / 2 - row.games * row.average
  const pair = own?.pairs.get(row.key)

  return {
    leader: shown.leader,
    base: shown.base,
    aspect: shown.aspect,
    label: shown.label,
    weight: shown.weight,
    games: row.games,
    wins: record.wins,
    losses: record.losses,
    draws: record.draws,
    averagePercentage: row.average === null ? null : round2(row.average * 100),
    edge: edge === null ? null : round2(edge),
    behind: edge !== null && edge <= -BEHIND_BY_GAMES,
    tournament:
      own && pair
        ? {
            matches: pair.matches,
            wins: pair.wins,
            losses: pair.matches - pair.wins - pair.draws,
            draws: pair.draws,
            expectedPercentage: round2(matchupExpectation(field.model, pair, own.rate) * 100),
          }
        : null,
  }
}

/**
 * The single-game rate p a best-of-three record comes from: the match is won
 * with two games of three, p²(3 - 2p). Increasing on [0, 1], so halving the
 * interval finds it.
 */
export function gameRateFor(matchRate: number): number {
  let low = 0
  let high = 1
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2
    if (middle * middle * (3 - 2 * middle) < matchRate) low = middle
    else high = middle
  }
  return (low + high) / 2
}

const round1 = (value: number) => Number(value.toFixed(1))
const round2 = (value: number) => Number(value.toFixed(2))

/** How far behind an average deck a matchup must be to count as one to practise. */
const BEHIND_BY_GAMES = 1
/** Below this share of the games its weight asks for, a deck counts as seldom met. */
const PRACTICE_SHARE = 0.5
const MIN_EXPECTED_GAMES = 2
