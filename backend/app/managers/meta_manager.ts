import responseCache from '#services/response_cache_service'
import transactionService from '#services/transaction_service'
import {
  ASPECTS,
  aspectSql,
  COMMON_BASE_SUFFIX,
  baseArchetypeSql,
  leaderLabelSql,
  MAX_COPIES,
} from '#constants/star_wars'
import {
  DEFAULT_VARIANT,
  DISPLAY_CURRENCY,
  headlinePrice,
  PRICE_SOURCE_CURRENCY,
  type PriceSource,
} from '#constants/prices'
import CurrencyManager from '#managers/currency_manager'
import { entryScope, mergeScopes, tournamentScope, type SqlScope } from '#managers/sql_scope'
import { weekendOf, weekStartSql } from '#constants/weeks'
import type { ListFilter } from '#constants/list_query'
import {
  type Band,
  CUT_GROUPS,
  DEFAULT_META_DIMENSION,
  KEPT_EACH_WEEK,
  type MetaCut,
  type MetaDimension,
  type Movement,
} from '#constants/meta'

// Capped: a set-wide scope can miss a hundred small events, and listing them all
// buries the few that matter in the window being read.
const MISSING_LIMIT = 50

const MELEE_JOB_NAME = 'ImportMeleeTournaments'

// A season: enough to tell one bad weekend from a habit.
const WEEK_LIMIT = 12

export type CardCopyStats = {
  zone: 'main' | 'side'
  quantity: number
  /** Distinct decklists running exactly this many copies in this zone. */
  decks: number
  matches: number
  games: number
  winPercentage: number
}

/**
 * A card in one zone against the lists without it in that zone. The card-level
 * `without` cannot answer a sideboard question: a staple every main deck runs leaves
 * almost nobody in the group that skipped it.
 */
export type CardZoneStats = {
  zone: 'main' | 'side'
  decks: number
  matches: number
  games: number
  winPercentage: number
  without: { decks: number; matches: number; games: number; winPercentage: number } | null
}

export type DeckCardStats = {
  name: string
  /** Empty both for a card with no aspect and for a name that resolved to nothing. */
  aspects: string[]
  /** Decks running the card at all, in either zone; drives the default order. */
  decks: number
  copies: CardCopyStats[]
  /** The same comparison as `without`, asked once per zone; see CardZoneStats. */
  zones: CardZoneStats[]
  /**
   * The archetype's decks that left the card out. Against the archetype average, which
   * includes the card's own decks, a staple would look like it does nothing.
   */
  without: { decks: number; matches: number; games: number; winPercentage: number } | null
  /**
   * Main-deck inclusion here over inclusion among all lists on the same leader aspects;
   * 1 is "as everyone in these colours". Association, not performance - that is `without`.
   * Null where the leader's aspects are unknown or the card is not in the main deck.
   */
  lift: number | null
}

/**
 * What the archive holds for one scope, and what it misses: an event that never
 * published standings is invisible in every other figure.
 */
export type CoverageReport = {
  tournaments: number
  withStandings: number
  /** Players the events themselves declared, standings or not. */
  players: number
  entries: number
  entriesWithDeck: number
  /** Read, but short of what melee declares the list holds; see DECK_STATES. */
  entriesPartial: number
  /** Published and marked Not Valid by melee. */
  entriesInvalid: number
  /** No list published at all: nothing to read, and no link to read it from. */
  entriesUnpublished: number
  firstDate: string | null
  lastDate: string | null
  /** The events with no standings at all, newest first. */
  missing: {
    id: number
    type: string
    location: string
    country: string
    date: string
    players: number
    /** A name, not a link: organiser pages carry contact details and sit behind a login. */
    organizer: string | null
  }[]
  /** The same tally per week, to tell one bad weekend from a gap every weekend. */
  weeks: { week: string; weekend: string; tournaments: number; withStandings: number }[]
  /** True when the list above was cut; see MISSING_LIMIT. */
  missingTruncated: boolean
  /** When the importer last finished a run, whatever it found. */
  lastImportAt: string | null
}

export type DeckCardsReport = {
  leader: string
  base: string
  aspect: string
  /** Null for every opponent. Echoed so a late response cannot mislabel a matchup. */
  opponent: { leader: string; base: string } | null
  /** The archetype's own numbers, so a card's split has something to beat. */
  baseline: { decks: number; matches: number; games: number; winPercentage: number }
  cards: DeckCardStats[]
}

export type GameRecord = {
  games: number
  gameWins: number
  gameLosses: number
  gameDraws: number
  gameWinPercentage: number
}

export type MatchupArchetype = GameRecord & {
  leader: string
  base: string
  aspect: string
  /** The row's name, whichever of the two above the axis filled in. */
  label: string
  matches: number
  wins: number
  losses: number
  draws: number
  winPercentage: number
  /** The deck's slice of the field, by entries: how often it is met. */
  share: number
}

/** A deck in the matrix, with the rate its whole record supports. */
export type MatrixDeck = MatchupArchetype & { shrunkWinPercentage: number }

/** One opponent of a deck, with what to expect from the pairing. */
export type DeckMatchup = MatchupArchetype & { expected: number }

export type MatchupCell = GameRecord & {
  player: number
  opponent: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Match win rate, the measure a matchup is normally quoted in. */
  winPercentage: number
  /**
   * What to expect from the pairing: the deck's own rate, moved by this matchup as far
   * as its matches justify. See matchupExpectation.
   */
  expected: number
}

export type ArchetypePilot = {
  playerId: number
  name: string
  entries: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Top 8 finishes and titles, from 16 players up; see PALMARES_EVENT. */
  top8: number
  titles: number
  /** Best finish at a finished event, whatever its size. Null where none finished. */
  bestRank: number | null
}

export type ArchetypePilotsReport = {
  pilots: ArchetypePilot[]
  /** The archetype's whole palmarès, not only the pilots listed. */
  top8: number
  titles: number
  /** Titles over top 8 finishes: how often a cut became a win. Null with no cut. */
  titleConversion: number | null
}

export type MatchupReport = {
  archetypes: MatrixDeck[]
  cells: MatchupCell[]
}

export type CardArchetypeUsage = {
  leader: string
  base: string
  aspect: string
  decks: number
  archetypeDecks: number
  /** decks / archetypeDecks, as a percentage. */
  inclusion: number
  averageCopies: number
  matches: number
  games: number
  winPercentage: number
  /** Null where every deck of the archetype runs it, so there is nothing to compare against. */
  withoutWinPercentage: number | null
  delta: number | null
}

export type CardMetaSummary = {
  /** Archetypes running the card at all, over the archetypes in the scope. */
  archetypes: number
  totalArchetypes: number
  averageCopies: number
  /** Share of the decks running it that run the full playset. */
  playsetPercentage: number
  games: number
  winPercentage: number
  /** The same measure over the decks that left the card out; see cardSummary. */
  withoutWinPercentage: number | null
  delta: number | null
  /** Entries of decks running the card at events with a cut (AT_CUT), and the ones through. */
  conversionEntries: number
  conversionMade: number
  rawConversionPercentage: number | null
  conversionPercentage: number | null
  /** What a deck nobody chose would have converted at the same events: the baseline. */
  expectedConversionPercentage: number | null
  /** The figure shown; see CutRates.lift. */
  conversionLift: number | null
}

export type CardTrend = {
  buckets: string[]
  /** Null where the scope had no decks that period: a gap, not a zero. */
  inclusion: (number | null)[]
}

/** Starts at the first price import: nothing was recorded before it, and none is invented. */
export type CardPriceTrend = {
  days: string[]
  prices: (number | null)[]
}

export type CardPriceSummary = {
  source: PriceSource
  currency: string
  price: number
  low: number | null
  fetchedAt: string | null
}

export type CardMetaReport = {
  cardId: number
  name: string
  price: CardPriceSummary | null
  priceTrend: CardPriceTrend
  /** Decks running the card anywhere in the scope, and the field it is measured against. */
  decks: number
  totalDecks: number
  inclusion: number
  summary: CardMetaSummary
  trend: CardTrend
  archetypes: CardArchetypeUsage[]
}

export type CardHighlight = {
  cardId: number
  name: string
  /** Decklists running it in the main deck, and the share of the field that is. */
  decks: number
  inclusion: number
  /** Raw game win rate of those decks. */
  winPercentage: number
  /** The same archetypes' decks without the card, shrunk; see cardSummary. Null if none. */
  withoutWinPercentage: number | null
  delta: number | null
}

export type CardPriceMove = {
  cardId: number
  name: string
  currency: string
  price: number
  previous: number
  changePercentage: number
  from: string
  to: string
}

export type TournamentDeck = {
  leader: string
  base: string
  aspect: string
  entries: number
  share: number
  /** The same share over the field this event is read against. */
  fieldShare: number | null
  delta: number | null
  matches: number
  wins: number
  draws: number
  /** Raw, always: five rounds leave nothing to shrink toward. */
  winPercentage: number | null
  best: number | null
}

export type TournamentDecksReport = {
  entries: number
  fieldEntries: number
  field: { set: string | null; format: string | null }
  decks: TournamentDeck[]
}

export type TournamentCard = {
  cardId: number | null
  name: string
  /** Decklists of this event with it in the main deck. */
  decks: number
  inclusion: number
  /** The same share over the field this event is read against. Null if unplayed there. */
  fieldInclusion: number | null
  delta: number | null
  averageCopies: number
}

export type TournamentCardsReport = {
  /** Countable decklists in the event, and in the field it is compared against. */
  decks: number
  fieldDecks: number
  field: { set: string | null; format: string | null }
  mostPlayed: TournamentCard[]
  standOut: TournamentCard[]
}

export type CardHighlightsReport = {
  /** The field the two shortlists are measured over, so a reader can size them. */
  decks: number
  mostPlayed: CardHighlight[]
  bestPerforming: CardHighlight[]
  risers: CardPriceMove[]
  fallers: CardPriceMove[]
  priceWindowDays: number
}

export const TREND_BUCKETS = ['week', 'month'] as const

export type TrendBucket = (typeof TREND_BUCKETS)[number]

/**
 * The meta win rate against chance, not against the other decks - a relative tier
 * always fills every tier. With tournament samples most decks are `level`, and that
 * is the finding.
 */
export function bandOf(interval: [number, number], matches: number, bar: number): Band {
  if (matches < bar) return 'thin'
  if (interval[0] > 50) return 'above'
  if (interval[1] < 50) return 'below'
  return 'level'
}

/** z for a two-sided 95% interval. */
export const Z95 = 1.96

/** Under this a share moves by a list or two, and an arrow would be read as a trend. */
const FEWEST_LISTS_TO_MOVE = 10

/**
 * Up or down only where the recent share leaves the whole one by more than drawing the
 * lists at random would. `spread` is how far apart the two weighings are, the same for
 * every deck of a scope: zero when it holds a single week.
 */
export function movementOf(
  deck: { lists: number; share: number; recentShare: number },
  spread: number
): Movement {
  const change = deck.recentShare - deck.share
  const chance = Z95 * Math.sqrt(deck.share * (1 - deck.share) * spread)
  if (deck.lists < FEWEST_LISTS_TO_MOVE || Math.abs(change) <= chance) return 'steady'
  return change > 0 ? 'up' : 'down'
}

/**
 * 95% interval from the same Beta as the shrunk point (prior as pseudo-counts), so a
 * thin deck gets the prior's width, not the width of its three matches.
 */
export function shrunkInterval(
  successes: number,
  trials: number,
  prior: { mean: number; strength: number }
): [number, number] {
  const alpha = successes + prior.strength * prior.mean
  const beta = trials - successes + prior.strength * (1 - prior.mean)
  const total = alpha + beta
  if (total <= 0) return [0, 100]
  const mean = alpha / total
  const sd = Math.sqrt((alpha * beta) / (total * total * (total + 1)))
  return [round2(clamp(mean - Z95 * sd, 0, 1) * 100), round2(clamp(mean + Z95 * sd, 0, 1) * 100)]
}

// The games a rate needs before it reads as more than noise: sqrt of the average sample,
// the rate at which a rate's error shrinks. The matchup matrix greys cells by this rule.
function minGamesToRead(populated: number[]): number {
  if (populated.length === 0) return 1
  const mean = populated.reduce((sum, games) => sum + games, 0) / populated.length
  return Math.max(1, Math.round(Math.sqrt(mean)))
}

export type TrendPoint = {
  /** ISO date of the period's first day; the period runs to the day before the next one. */
  bucket: string
  decks: number
  matches: number
  metaPercentage: number
  /** Shrunk like the meta table's rate, so a four-match period still reads. */
  winPercentage: number | null
  rawWinPercentage: number | null
  /**
   * Entries that went through their event's cut, shrunk toward the expected rate below;
   * see AT_CUT. Null where the archetype was at no such event that period.
   */
  conversionPercentage: number | null
  rawConversionPercentage: number | null
  expectedConversionPercentage: number | null
  /** What the trend plots; see CutRates.lift. */
  conversionLift: number | null
  conversionEntries: number
}

export type DeckTrend = {
  leader: string
  base: string
  aspect: string
  /** Oldest first, and only the periods of `buckets` the archetype was played in. */
  points: TrendPoint[]
}

export type TrendReport = {
  bucket: TrendBucket
  buckets: string[]
  decks: DeckTrend[]
}

export type DeckScore = {
  /** Empty on an axis that does not name a leader; see dimensionSql. */
  leader: string
  base: string
  /** SWU aspect the archetype is coloured by. Empty where the axis has none. */
  aspect: string
  /** The row's name, whichever of the two above the axis filled in. */
  label: string
  /** Decklists brought, the unit meta share is counted in. */
  entries: number
  /** Byes excluded: a free win is not evidence about the deck. */
  totalMatches: number
  totalGames: number
  matchWins: number
  matchLosses: number
  matchDraws: number
  rawWinPercentage: number
  winPercentage: number
  /** Games rather than matches. Always raw. */
  gameWinPercentage: number
  metaPercentage: number
  /** The same share with the newest weeks counting most; see KEPT_EACH_WEEK. */
  recentPercentage: number
  /** Whether the two shares differ by more than chance; see movementOf. */
  movement: Movement
  /**
   * Recent share x shrunk win rate, normalised to sum to 100: "what will I face", and the
   * rank order. Share x (win rate - 50) was tried and dropped: a popular deck at 49% sank
   * to the bottom and nobody could say what the order meant.
   */
  metaRelevance: number
  /**
   * Win rate against the field weighted by relevance, not as met: each matchup's
   * departure from the deck's record is shrunk, and an unmet opponent counts at the
   * deck's own rate. See weighMatchups.
   */
  metaWinPercentage: number
  /** Unshrunk, over the opponents met. Null where it met nobody in the field. */
  rawMetaWinPercentage: number | null
  /** 95% interval of the shrunk win rate, from the shrinking's own Beta. Lowest first. */
  winInterval: [number, number]
  /**
   * The win interval shifted to the meta win rate: matchups move the rate, not the
   * evidence under it, which is the deck's own matches.
   */
  metaWinInterval: [number, number]
  /** The label the meta win rate reads as; see bandOf. */
  band: Band
  /**
   * Entries that went through their event's first cut, over entries at events with one
   * (AT_CUT), shrunk toward the expected rate below. Null where the archetype was at no
   * such event: not the same as "never converted".
   */
  conversionPercentage: number | null
  rawConversionPercentage: number | null
  /** What a deck nobody chose would have converted at the same events; see CUT_ODDS. */
  expectedConversionPercentage: number | null
  /** What the column shows and sorts by; see CutRates.lift. */
  conversionLift: number | null
  conversionEntries: number
}

export type SplitGroup = {
  /** Matches a key in CUT_GROUPS; the client names it. */
  key: string
  entries: number
  /** Share of every deck in scope. */
  share: number
  /** See CutRates.lift. Null where no event in scope had a cut. */
  conversionLift: number | null
  matches: number
  /** Raw: the groups together are the field, so shrinking would pull them into each other. */
  winPercentage: number
}

export type SplitReport = {
  cut: MetaCut
  groups: SplitGroup[]
  entries: number
}

export type ComparedSide = {
  entries: number
  share: number
  matches: number
  winPercentage: number
  rawWinPercentage: number
}

export type ComparedDeck = {
  leader: string
  base: string
  aspect: string
  label: string
  left: ComparedSide | null
  right: ComparedSide | null
  /** Points of share gained or lost, counting an absence as zero. */
  deltaShare: number
  /** Null unless both sides played it; see compareScopes. */
  deltaWin: number | null
}

export type ScopeComparison = {
  decks: ComparedDeck[]
  leftEntries: number
  rightEntries: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const round2 = (value: number) => Number(value.toFixed(2))
const shift = (interval: [number, number], by: number): [number, number] => [
  round2(clamp(interval[0] + by, 0, 100)),
  round2(clamp(interval[1] + by, 0, 100)),
]

/** The separator cannot occur in a card name, so two pairs never share a key. */
export const archetypeKey = (leader: string, base: string) => `${leader}||${base}`

/** archetypeKey over any number of columns, so a period can lead the key. */
const groupKey = (values: string[]) => values.join('||')

const UNKNOWN_LABEL = 'Unknown'

function gameRecord(row: Record<string, unknown>): GameRecord {
  const gameWins = Number(row.gameWins ?? 0)
  const gameLosses = Number(row.gameLosses ?? 0)
  const gameDraws = Number(row.gameDraws ?? 0)
  const games = gameWins + gameLosses + gameDraws

  return {
    games,
    gameWins,
    gameLosses,
    gameDraws,
    gameWinPercentage: round2(rate(gameWins, gameDraws, games) * 100),
  }
}

/**
 * An entry counts toward the cut rate at a finished event whose first cut left at least
 * half of the room out (see firstCut): where most of the room goes through, passing says
 * nothing about the deck, and eighth after round three is not a cut. Without a rank an
 * entry cannot be placed either side of it.
 */
export const AT_CUT = `(t.finished and t.cut_size is not null and t.cut_size * 2 <= t.players
  and e.rank is not null)`

/** The standings rank everyone who went through the cut above everyone who did not. */
export const MADE_CUT = `(e.rank <= t.cut_size)`

/**
 * The chance a deck nobody chose has of going through: places over players. Summed over
 * a deck's entries it is how many would have gone through at the same events, which is
 * what a deck's cut rate is read against - the cut each event really had, not a top 8
 * for all, which is half of sixteen players and one in a hundred of eight hundred.
 */
export const CUT_ODDS = `(t.cut_size::float8 / nullif(t.players, 0))`

const NO_CUT: CutRecord = { entries: 0, made: 0, expected: 0 }

/** A row's conversion figures, as the reports return them. */
function conversionFields(record: CutRecord, strength: number) {
  const rates = cutRates(record, strength)
  const lift = rates?.lift ?? null
  return {
    conversionEntries: record.entries,
    conversionPercentage: rates ? round2(rates.rate * 100) : null,
    rawConversionPercentage: rates ? round2(rates.raw * 100) : null,
    expectedConversionPercentage: rates ? round2(rates.expected * 100) : null,
    conversionLift: lift === null ? null : round2(lift),
  }
}

/** Palmares are top 8s and titles as such, counted from 16 players up. */
const TOP_EIGHT = 8
export const PALMARES_EVENT = `t.players >= 16 and t.finished`

const PILOT_LIMIT = 10

const TOURNAMENT_CARD_LIMIT = 12

/** A card has to be in this share of the room before it can be a signature. */
const STAND_OUT_FLOOR = 0.05

const HIGHLIGHT_LIMIT = 5

/**
 * A fortnight covers the weekend that moves a card and is still news. The floor is in
 * the shop's currency, before conversion: on cent-priced bulk, rounding alone is a
 * double-digit percentage.
 */
const PRICE_WINDOW_DAYS = 14
const PRICE_FLOOR = 0.5

/**
 * Beyond 4x either way it is the import, not the market: one card has several shop
 * products, and a day matched to the serialized printing quotes a common at forty euro.
 */
const PRICE_MAX_RATIO = 4

/**
 * A draw is half a win. Counted as a loss, a deck that draws often looks beaten by decks
 * it never lost to, and SWU's timed rounds draw often enough to move a table.
 */
const rate = (wins: number, draws: number, total: number) =>
  total > 0 ? (wins + draws / 2) / total : 0

export type Sample = {
  successes: number
  trials: number
  /**
   * Overrides the common mean: a matchup is read against its own deck's rate, or deck
   * strength would count as matchup spread and every matchup would be shrunk too little.
   */
  expected?: number
}

/**
 * Prior strength for shrinking small samples, read off the field (beta-binomial method
 * of moments): observed spread between samples minus what sampling alone produces is what
 * they really differ by. A tight field shrinks hard, a spread-out one barely.
 *
 * Only readable samples feed the spread, and the prior never outweighs the best-evidenced
 * one: otherwise hundreds of one-entry archetypes read as pure noise and flattened a
 * 400-entry deck onto the field mean.
 */
export function shrinkage(samples: Sample[]): { mean: number; strength: number } {
  const trials = samples.reduce((sum, s) => sum + s.trials, 0)
  const successes = samples.reduce((sum, s) => sum + s.successes, 0)
  const mean = trials > 0 ? successes / trials : 0.5
  const rated = samples.filter((s) => s.trials > 0)

  const expected = (s: Sample) => s.expected ?? mean
  const variance = (s: Sample) => expected(s) * (1 - expected(s))

  const spread = trials > 0 ? rated.reduce((sum, s) => sum + s.trials * variance(s), 0) / trials : 0
  // A field of one deck, or one that never lost, has no spread to read.
  if (rated.length < 2 || spread <= 0) return { mean, strength: trials }

  const bar = minGamesToRead(rated.map((s) => s.trials))
  const readable = rated.filter((s) => s.trials >= bar)
  // Capped at the strongest row: past that the prior stops correcting and becomes the answer.
  const cap = Math.max(...rated.map((s) => s.trials))
  if (readable.length < 2) return { mean, strength: cap }

  const weight = readable.reduce((sum, s) => sum + s.trials, 0)
  const observed =
    readable.reduce((sum, s) => sum + s.trials * (s.successes / s.trials - expected(s)) ** 2, 0) /
    weight
  // What sampling alone would have produced, given these sample sizes.
  const sampling = readable.reduce((sum, s) => sum + variance(s), 0) / weight
  const between = observed - sampling

  if (between <= 0) return { mean, strength: cap }
  const readableSpread = readable.reduce((sum, s) => sum + s.trials * variance(s), 0) / weight
  return { mean, strength: clamp(readableSpread / between, 1, cap) }
}

export const shrink = (
  successes: number,
  trials: number,
  prior: { mean: number; strength: number }
) => (successes + prior.strength * prior.mean) / (trials + prior.strength)

/** Entries at events with a cut, those that went through, and how many were expected to. */
export type CutRecord = { entries: number; made: number; expected: number }

export type CutRates = {
  /** Shrunk toward `expected`, so three entries cannot read as a deck that always converts. */
  rate: number
  raw: number
  /** The rate a deck nobody chose would have had at the same events. */
  expected: number
  /**
   * How many times the expected rate the shrunk one is, 1 being what any deck would have
   * done at the same events. It is the one figure that reads alike at a sixteen-player
   * store and at a Galactic Open, so it is the one shown and sorted by: a table sorted by
   * a number it does not show looks unsorted.
   */
  lift: number | null
}

/**
 * How hard cut rates are pulled, read off the field like a win rate's. Each record is
 * read against its own expected rate rather than the field's: decks are taken to unlike
 * events, and against the field's rate a deck played mostly at small events would look
 * like it converts by default.
 */
export function cutStrength(records: CutRecord[]): number {
  const samples: Sample[] = []
  for (const record of records) {
    if (record.entries === 0) continue
    samples.push({
      successes: record.made,
      trials: record.entries,
      expected: record.expected / record.entries,
    })
  }
  return shrinkage(samples).strength
}

/** Null with no entry at an event with a cut: not the same as never going through. */
export function cutRates(record: CutRecord, strength: number): CutRates | null {
  if (record.entries === 0) return null

  const expected = record.expected / record.entries
  const shrunk = shrink(record.made, record.entries, { mean: expected, strength })
  return {
    rate: shrunk,
    raw: record.made / record.entries,
    expected,
    lift: expected > 0 ? shrunk / expected : null,
  }
}

/** One archetype against one opponent archetype, both keyed by archetypeKey. */
export type PairRecord = {
  player: string
  opponent: string
  matches: number
  wins: number
  losses: number
  draws: number
  gameWins: number
  gameLosses: number
  gameDraws: number
  /** Wins plus half the draws, the numerator every rate here is taken over. */
  successes: number
}

export type MatchupModel = {
  pairs: PairRecord[]
  /** A deck's raw record over its pairs, which its matchups scatter around. */
  recordRate: (player: string) => number
  /** Matches at which a matchup's departure from that record counts half. */
  strength: number
}

/** The ranking of a scope with the matchups and rates behind it. */
export type ScoredField = {
  scores: DeckScore[]
  model: MatchupModel
  /** Each deck's shrunk win rate, by archetypeKey. */
  ownRate: Map<string, number>
}

/**
 * The deck's shrunk rate plus this matchup's departure from its raw record, shrunk
 * toward zero. Shrinking the cell toward the shrunk rate instead would spend the deck's
 * matches twice and lift a deck above its own rate for meeting heavy-weighted decks.
 */
export function matchupExpectation(
  model: MatchupModel,
  pair: Pick<PairRecord, 'player' | 'matches' | 'successes'>,
  own: number
): number {
  if (pair.matches === 0) return own
  const departure =
    (pair.matches / (pair.matches + model.strength)) *
    (pair.successes / pair.matches - model.recordRate(pair.player))
  return clamp(own + departure, 0, 1)
}

/** Every deck that met another, with its whole record, in the order of the ranking. */
function matrixDecks(pairs: PairRecord[], { scores, ownRate }: ScoredField): MatrixDeck[] {
  const records = new Map<string, PairRecord>()
  for (const pair of pairs) {
    const record = records.get(pair.player)
    records.set(pair.player, record ? addedUp(record, pair) : pair)
  }

  const decks: MatrixDeck[] = []
  for (const score of scores) {
    const key = archetypeKey(score.leader, score.base)
    const record = records.get(key)
    if (!record) continue

    const { matches, wins, losses, draws } = record
    const winPercentage = round2(rate(wins, draws, matches) * 100)
    decks.push({
      leader: score.leader,
      base: score.base,
      aspect: score.aspect,
      label: score.label,
      share: score.metaPercentage,
      shrunkWinPercentage: round2((ownRate.get(key) ?? winPercentage / 100) * 100),
      matches,
      wins,
      losses,
      draws,
      winPercentage,
      ...gameRecord(record),
    })
  }
  return decks
}

/** A deck's record over one opponent and the next. */
function addedUp(record: PairRecord, pair: PairRecord): PairRecord {
  return {
    ...record,
    matches: record.matches + pair.matches,
    wins: record.wins + pair.wins,
    losses: record.losses + pair.losses,
    draws: record.draws + pair.draws,
    gameWins: record.gameWins + pair.gameWins,
    gameLosses: record.gameLosses + pair.gameLosses,
    gameDraws: record.gameDraws + pair.gameDraws,
    successes: record.successes + pair.successes,
  }
}

/** The decks with the most matches, left in the order they came in. */
function decksWithMostMatches(decks: MatrixDeck[], limit: number | null): MatrixDeck[] {
  if (limit === null) return decks
  const kept = new Set([...decks].sort((a, b) => b.matches - a.matches).slice(0, limit))
  return decks.filter((deck) => kept.has(deck))
}

/** What happened between the decks of the matrix, each named by its place in it. */
function matrixCells(
  pairs: PairRecord[],
  decks: MatrixDeck[],
  { model, ownRate }: ScoredField
): MatchupCell[] {
  const placeOf = new Map(decks.map((deck, i) => [archetypeKey(deck.leader, deck.base), i]))

  const cells: MatchupCell[] = []
  for (const pair of pairs) {
    const player = placeOf.get(pair.player)
    const opponent = placeOf.get(pair.opponent)
    if (player === undefined || opponent === undefined) continue

    const { matches, wins, losses, draws } = pair
    cells.push({
      expected: round2(matchupExpectation(model, pair, ownRate.get(pair.player) ?? 0.5) * 100),
      player,
      opponent,
      matches,
      wins,
      losses,
      draws,
      winPercentage: round2(rate(wins, draws, matches) * 100),
      ...gameRecord(pair),
    })
  }
  return cells
}

/**
 * Each deck's rate against a weighted field (weights sum to 100). Unmet opponents count
 * at the deck's own rate, so matchups in line with its record leave it unchanged.
 * `faced` is the share of the field's weight actually played.
 */
export function weighMatchups(
  model: MatchupModel,
  ownRate: Map<string, number>,
  weights: Map<string, number>
): Map<string, { shrunk: number; raw: number | null; faced: number }> {
  const totals = new Map<string, { shift: number; faced: number; rawSum: number }>()
  for (const pair of model.pairs) {
    const weight = weights.get(pair.opponent) ?? 0
    const own = ownRate.get(pair.player)
    if (weight <= 0 || own === undefined || pair.matches === 0) continue

    const total = totals.get(pair.player) ?? { shift: 0, faced: 0, rawSum: 0 }
    total.shift += (weight / 100) * (matchupExpectation(model, pair, own) - own)
    total.faced += weight
    total.rawSum += weight * (pair.successes / pair.matches)
    totals.set(pair.player, total)
  }

  return new Map(
    [...ownRate].map(([key, own]) => {
      const total = totals.get(key)
      return [
        key,
        {
          shrunk: own + (total?.shift ?? 0),
          raw: total && total.faced > 0 ? total.rawSum / total.faced : null,
          faced: total?.faced ?? 0,
        },
      ]
    })
  )
}

// From #constants/star_wars, so these queries and the TypeScript rule cannot drift apart.
const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
const OPP_ASPECT = aspectSql('obc', 'oe.base_name')

/**
 * The leader, base and aspect each axis groups by, built per side so both axes of the
 * matchup matrix agree on what a row is. A half the axis does not name is '' rather
 * than null, since it is printed and used as a key.
 */
type DimensionGroup = { leader: string; base: string; aspect: string }

export function dimensionSql(
  dimension: MetaDimension,
  side: 'player' | 'opponent'
): DimensionGroup {
  const leaderCard = side === 'player' ? 'lc' : 'olc'
  const baseCard = side === 'player' ? 'bc' : 'obc'
  const entry = side === 'player' ? 'e' : 'oe'

  const leader = leaderLabelSql(leaderCard, `${entry}.leader_name`)
  const base = baseArchetypeSql(baseCard, `${entry}.base_name`)
  const aspect = aspectSql(baseCard, `${entry}.base_name`)

  // An unreadable aspect and an unresolved base are both "unknown": one row, not two.
  const unknownAspect = `case when coalesce(${aspect}, '') in ('', 'Unknown') then 'Unknown' else ${aspect} end`

  // Sorted: aspects are stored in printed order, which varies, so Aggression/Heroism and
  // Heroism/Aggression came back as two archetypes.
  const leaderAspects = `coalesce(
    nullif(
      array_to_string(array(select jsonb_array_elements_text(${leaderCard}.aspects) order by 1), ' '),
      ''
    ),
    'Unknown'
  )`

  // The pair's coloured aspect (alignments have no colour). It is part of the grouping,
  // or one pair splits into two rows, so it is picked here rather than on the client.
  const leaderAspectColour = `coalesce(
    (
      select value from jsonb_array_elements_text(${leaderCard}.aspects) as t(value)
      where value in (${ASPECTS.map((aspect_) => `'${aspect_}'`).join(', ')})
      order by value
      limit 1
    ),
    ''
  )`

  switch (dimension) {
    case 'leader':
      // The leader's own aspects: the base varies per player, so colouring by it is arbitrary.
      return { leader, base: `''`, aspect: `coalesce(${leaderCard}.aspects->>0, '')` }
    case 'base':
      return { leader: `''`, base, aspect }
    case 'aspect':
      return { leader: `''`, base: unknownAspect, aspect: unknownAspect }
    case 'leaderAspects':
      return { leader: `''`, base: leaderAspects, aspect: leaderAspectColour }
    case 'set':
      return { leader: `''`, base: `coalesce(${leaderCard}.set, '')`, aspect: `''` }
    default:
      return { leader, base, aspect }
  }
}

/** tournaments is always joined: every report takes the list pages' tournament filters. */
const FROM_PLAYER = `
  from matches m
  join entries e on e.id = m.entry_id
  join tournaments t on t.id = e.tournament_id
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

/** The inner join on the opponent excludes byes. */
const FROM_BOTH = `${FROM_PLAYER}
  join entries oe on oe.id = m.opponent_entry_id
  left join cards olc on olc.id = oe.leader_card_id
  left join cards obc on obc.id = oe.base_card_id`

/** An entry whose leader and base both failed to resolve says nothing. */
const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`

/**
 * Lists whose cards can be counted (see DECK_STATES). A short or Not Valid list keeps its
 * archetype and matches, but every card it lacks would read as left out. An `absent` list
 * still holding cards counts; only those pay for the lookup, as a complete list always
 * has cards and checking every list tripled each card query. Only where cards are counted.
 */
export const COUNTABLE_DECK = `(e.deck_state = 'complete' or (e.deck_state = 'absent'
  and exists (select 1 from deck_cards counted where counted.entry_id = e.id)))`
const OPP_KNOWN = `not (${OPP_LEADER} = 'Unknown' and ${OPP_BASE} = 'Unknown')`

export default class MetaManager {
  /**
   * Share counts entries (one player, one deck, one event). Win rate counts every match
   * row from both sides, per match rather than per game, as swiss standings are. Byes are
   * excluded from every rate: they belong to the bracket, not the deck.
   */
  async getDeckScores(
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<DeckScore[]> {
    const { scores } = await this.scoreDecks(filters, dimension)
    return [...scores]
  }

  /** The ranking plus the matchups and shrunk rates behind it, for pages that reweigh them. */
  async scoreDecks(
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<ScoredField> {
    return responseCache.remember(`scores:${dimension}:${JSON.stringify(filters)}`, () =>
      this.computeScores(filters, dimension)
    )
  }

  private async computeScores(
    filters: ListFilter[],
    dimension: MetaDimension
  ): Promise<ScoredField> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const group = dimensionSql(dimension, 'player')

    // Every axis is just a different group by, which keeps shares summing to 100 on all.
    // By week first, because an older list weighs less; see KEPT_EACH_WEEK.
    const result = await trx.rawQuery(
      `with weekly as (
       select ${group.leader} as leader,
              ${group.base} as base,
              ${group.aspect} as aspect,
              date_trunc('week', t."date")::date as week,
              count(distinct e.id)::int as "playCount",
              count(*) filter (where m.opponent_entry_id is not null)::int as "matches",
              count(*) filter (
                where m.opponent_entry_id is not null and m.winner = 'player'
              )::int as "matchWins",
              count(*) filter (
                where m.opponent_entry_id is not null and m.winner = 'draw'
              )::int as "matchDraws",
              coalesce(sum(m.wins) filter (where m.opponent_entry_id is not null), 0)::int
                as "gameWins",
              coalesce(sum(m.losses) filter (where m.opponent_entry_id is not null), 0)::int
                as "gameLosses",
              coalesce(sum(m.draws) filter (where m.opponent_entry_id is not null), 0)::int
                as "gameDraws"
       ${FROM_PLAYER}
       where ${KNOWN}${scope.sql}
       group by 1, 2, 3, 4
       ), weighed as (
         select *, power(${KEPT_EACH_WEEK}::float8, (max(week) over () - week) / 7) as weight
         from weekly
       )
       select leader, base, aspect,
              sum("playCount")::int as "playCount",
              sum("playCount" * weight) as "recentCount",
              sum("playCount" * weight * weight) as "recentSquares",
              sum("matches")::int as "matches",
              sum("matchWins")::int as "matchWins",
              sum("matchDraws")::int as "matchDraws",
              sum("gameWins")::int as "gameWins",
              sum("gameLosses")::int as "gameLosses",
              sum("gameDraws")::int as "gameDraws"
       from weighed
       group by 1, 2, 3`,
      scope.bindings
    )
    const cuts = await this.cutRecords(scope, [group.leader, group.base])

    const stats = (result.rows as Record<string, unknown>[]).map((row) => {
      const gameWins = Number(row.gameWins ?? 0)
      const gameDraws = Number(row.gameDraws ?? 0)
      return {
        leader: String(row.leader),
        base: String(row.base),
        aspect: String(row.aspect ?? ''),
        playCount: Number(row.playCount ?? 0),
        recentCount: Number(row.recentCount ?? 0),
        recentSquares: Number(row.recentSquares ?? 0),
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        matchDraws: Number(row.matchDraws ?? 0),
        gameWins,
        gameDraws,
        games: gameWins + Number(row.gameLosses ?? 0) + gameDraws,
        cut: cuts.get(archetypeKey(String(row.leader), String(row.base))) ?? NO_CUT,
      }
    })

    const totalOccurrences = stats.reduce((sum, s) => sum + s.playCount, 0) || 1
    const recentTotal = stats.reduce((sum, s) => sum + s.recentCount, 0) || 1
    const recentSquares = stats.reduce((sum, s) => sum + s.recentSquares, 0)
    const recentSpread = Math.max(0, recentSquares / recentTotal ** 2 - 1 / totalOccurrences)

    const winPrior = shrinkage(
      stats.map((s) => ({ successes: s.matchWins + s.matchDraws / 2, trials: s.matches }))
    )
    const cutPull = cutStrength(stats.map((s) => s.cut))

    const rated = stats.map((s) => ({
      ...s,
      key: archetypeKey(s.leader, s.base),
      metaPct: (s.playCount / totalOccurrences) * 100,
      recentPct: (s.recentCount / recentTotal) * 100,
      smoothedWin: shrink(s.matchWins + s.matchDraws / 2, s.matches, winPrior) * 100,
      winInterval: shrunkInterval(s.matchWins + s.matchDraws / 2, s.matches, winPrior),
    }))

    // The bar the pages grey a figure under, so a thin band and a grey number agree.
    const readingBar = minGamesToRead(stats.map((s) => s.matches).filter((n) => n > 0))

    // Smoothed, not raw: one 3-0 entry would weigh as much as two entries that broke even.
    const relevanceTotal = rated.reduce((sum, s) => sum + s.recentPct * s.smoothedWin, 0)
    const relevance = new Map(
      rated.map((s) => [
        s.key,
        relevanceTotal > 0 ? ((s.recentPct * s.smoothedWin) / relevanceTotal) * 100 : 0,
      ])
    )

    const ownRate = new Map(rated.map((s) => [s.key, s.smoothedWin / 100]))
    const model = await this.matchupModel(filters, dimension)
    const metaWin = weighMatchups(model, ownRate, relevance)

    const relevanceOf = (key: string) => relevance.get(key) ?? 0
    const metaWinOf = (s: (typeof rated)[number]) =>
      (metaWin.get(s.key)?.shrunk ?? s.smoothedWin / 100) * 100

    // Unrounded first, then stable tie-breaks: the one-entry tail all rounds to 0.00.
    rated.sort(
      (a, b) =>
        relevanceOf(b.key) - relevanceOf(a.key) ||
        b.playCount - a.playCount ||
        a.key.localeCompare(b.key)
    )

    const scores = rated.map((s) => {
      const against = metaWin.get(s.key)

      return {
        leader: s.leader,
        base: s.base,
        aspect: s.aspect,
        // Decided here so no client prints a stray separator for a one-half axis.
        label: [s.leader, s.base].filter(Boolean).join(' · ') || UNKNOWN_LABEL,
        entries: s.playCount,
        totalMatches: s.matches,
        totalGames: s.games,
        matchWins: s.matchWins,
        matchDraws: s.matchDraws,
        matchLosses: s.matches - s.matchWins - s.matchDraws,
        rawWinPercentage: round2(rate(s.matchWins, s.matchDraws, s.matches) * 100),
        winPercentage: round2(s.smoothedWin),
        gameWinPercentage: round2(rate(s.gameWins, s.gameDraws, s.games) * 100),
        metaPercentage: round2(s.metaPct),
        recentPercentage: round2(s.recentPct),
        movement: movementOf(
          { lists: s.playCount, share: s.metaPct / 100, recentShare: s.recentPct / 100 },
          recentSpread
        ),
        metaRelevance: round2(relevanceOf(s.key)),
        metaWinPercentage: round2(metaWinOf(s)),
        winInterval: s.winInterval,
        metaWinInterval: shift(s.winInterval, metaWinOf(s) - s.smoothedWin),
        band: bandOf(shift(s.winInterval, metaWinOf(s) - s.smoothedWin), s.matches, readingBar),
        rawMetaWinPercentage: against && against.raw !== null ? round2(against.raw * 100) : null,
        ...conversionFields(s.cut, cutPull),
      }
    })

    return { scores, model, ownRate }
  }

  /**
   * Each group's cut record, keyed by groupKey over the group's columns. One row per
   * entry before summing: over match rows, an entry's odds would count once for every
   * match it played.
   */
  private async cutRecords(scope: SqlScope, columns: string[]): Promise<Map<string, CutRecord>> {
    const trx = transactionService.getTransaction()
    const named = columns.map((column, i) => `${column} as g${i}`).join(', ')
    const names = columns.map((_, i) => `g${i}`).join(', ')

    const result = await trx.rawQuery(
      `with lists as (
         select ${named}, ${MADE_CUT} as made, ${CUT_ODDS} as odds
         ${FROM_PLAYER}
         where ${KNOWN} and ${AT_CUT}${scope.sql}
         group by e.id, t.id, lc.id, bc.id
       )
       select ${names},
              count(*)::int as entries,
              count(*) filter (where made)::int as made,
              sum(odds)::float8 as expected
       from lists
       group by ${names}`,
      scope.bindings
    )

    const records = new Map<string, CutRecord>()
    for (const row of result.rows as Record<string, unknown>[]) {
      const key = groupKey(columns.map((_, i) => String(row[`g${i}`])))
      records.set(key, {
        entries: Number(row.entries ?? 0),
        made: Number(row.made ?? 0),
        expected: Number(row.expected ?? 0),
      })
    }
    return records
  }

  /**
   * Every archetype against every other, over the rows the ranking counts, and how far a
   * matchup is trusted: most cells rest on two or three matches, and unshrunk a 2-0
   * against the most played deck would carry 100% at the largest weight.
   */
  private async matchupModel(
    filters: ListFilter[],
    dimension: MetaDimension
  ): Promise<MatchupModel> {
    const pairs = await this.pairRecords(filters, dimension)

    // The raw record over these pairs, not the shrunk rate, which is already pulled inward.
    const rowRecord = new Map<string, { successes: number; matches: number }>()
    for (const pair of pairs) {
      const record = rowRecord.get(pair.player) ?? { successes: 0, matches: 0 }
      record.successes += pair.successes
      record.matches += pair.matches
      rowRecord.set(pair.player, record)
    }
    const recordRate = (player: string) => {
      const record = rowRecord.get(player)
      return record && record.matches > 0 ? record.successes / record.matches : 0.5
    }

    const { strength } = shrinkage(
      pairs.map((pair) => ({
        successes: pair.successes,
        trials: pair.matches,
        expected: recordRate(pair.player),
      }))
    )

    return { pairs, recordRate, strength }
  }

  /**
   * What every deck did against every other. A placement filter always narrows the players,
   * and their opponents too with `cutOpponents`.
   *
   * A deck's name is worked out once per list and the matches are grouped by its number:
   * spelled out on both sides of every match, over the whole archive, it took seconds.
   */
  private async pairRecords(
    filters: ListFilter[],
    dimension: MetaDimension,
    { cutOpponents = false }: { cutOpponents?: boolean } = {}
  ): Promise<PairRecord[]> {
    const group = dimensionSql(dimension, 'player')
    const played = tournamentScope(filters)
    const placed = entryScope(filters)

    const result = await transactionService.getTransaction().rawQuery(
      `with lists as (
         select e.id, ${group.leader} as leader, ${group.base} as base, (true${placed.sql}) as placed
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where ${KNOWN}${played.sql}${cutOpponents ? placed.sql : ''}
       ),
       numbered as materialized (
         select id, leader, base, placed, dense_rank() over (order by leader, base) as deck
         from lists
       ),
       decks as (select distinct deck, leader, base from numbered),
       met as (
         select player.deck, opponent.deck as opp_deck,
                count(*)::int as matches,
                count(*) filter (where m.winner = 'player')::int as wins,
                count(*) filter (where m.winner = 'opponent')::int as losses,
                count(*) filter (where m.winner = 'draw')::int as draws,
                coalesce(sum(m.wins), 0)::int as "gameWins",
                coalesce(sum(m.losses), 0)::int as "gameLosses",
                coalesce(sum(m.draws), 0)::int as "gameDraws"
         from matches m
         join numbered player on player.id = m.entry_id and player.placed
         join numbered opponent on opponent.id = m.opponent_entry_id
         group by player.deck, opponent.deck
       )
       select mine.leader, mine.base, theirs.leader as opp_leader, theirs.base as opp_base, met.*
       from met
       join decks mine on mine.deck = met.deck
       join decks theirs on theirs.deck = met.opp_deck`,
      { ...played.bindings, ...placed.bindings }
    )

    return (result.rows as Record<string, unknown>[]).map((row) => {
      const wins = Number(row.wins)
      const draws = Number(row.draws)
      return {
        player: archetypeKey(String(row.leader), String(row.base)),
        opponent: archetypeKey(String(row.opp_leader), String(row.opp_base)),
        matches: Number(row.matches),
        wins,
        losses: Number(row.losses),
        draws,
        gameWins: Number(row.gameWins),
        gameLosses: Number(row.gameLosses),
        gameDraws: Number(row.gameDraws),
        successes: wins + draws / 2,
      }
    })
  }

  /**
   * The ranking for two scopes side by side, each shrunk against its own field. A deck
   * missing from a side is a zero share and a null rate: nobody brought it, so no record.
   */
  async compareScopes(
    left: ListFilter[],
    right: ListFilter[],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<ScopeComparison> {
    const [was, now] = await Promise.all([
      this.getDeckScores(left, dimension),
      this.getDeckScores(right, dimension),
    ])

    const rows = new Map<string, ComparedDeck>()
    const blank = (deck: DeckScore): ComparedDeck => ({
      leader: deck.leader,
      base: deck.base,
      aspect: deck.aspect,
      label: deck.label,
      left: null,
      right: null,
      deltaShare: 0,
      deltaWin: null,
    })

    const side = (deck: DeckScore) => ({
      entries: deck.entries,
      share: deck.metaPercentage,
      matches: deck.totalMatches,
      winPercentage: deck.winPercentage,
      rawWinPercentage: deck.rawWinPercentage,
    })

    for (const deck of was) {
      const row = rows.get(deck.label) ?? blank(deck)
      row.left = side(deck)
      rows.set(deck.label, row)
    }

    for (const deck of now) {
      const row = rows.get(deck.label) ?? blank(deck)
      row.right = side(deck)
      rows.set(deck.label, row)
    }

    const compared = [...rows.values()].map((row) => ({
      ...row,
      deltaShare: round2((row.right?.share ?? 0) - (row.left?.share ?? 0)),
      // Both sides only: a missing rate means "not played", not "lost every match".
      deltaWin:
        row.left && row.right ? round2(row.right.winPercentage - row.left.winPercentage) : null,
    }))

    return {
      decks: compared.sort((a, b) => Math.abs(b.deltaShare) - Math.abs(a.deltaShare)),
      leftEntries: was.reduce((sum, deck) => sum + deck.entries, 0),
      rightEntries: now.reduce((sum, deck) => sum + deck.entries, 0),
    }
  }

  /**
   * The field in three or four groups: how much each is brought, wins and makes the cut.
   * Win rate is raw here only: the groups together are the field, so shrinking would
   * pull them toward each other and erase the difference being asked about.
   */
  async getSplit(filters: ListFilter[] = [], cut: MetaCut = 'base'): Promise<SplitReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    // From COMMON_BASE_SUFFIX, so a new kind of common base is one entry there.
    const variant = Object.entries(COMMON_BASE_SUFFIX)
      .map(([set, suffix]) => `when '${set}' then '${suffix.trim().toLowerCase()}'`)
      .join(' ')

    const GROUP_SQL: Record<MetaCut, string> = {
      base: `case
               when bc.id is null then 'unknown'
               when bc.rarity <> 'Common' then 'ability'
               else (case bc.set ${variant} else 'plain' end)
             end`,
      leaderForce: `case when exists (
                      select 1
                      from jsonb_array_elements_text(coalesce(lc.traits, '[]'::jsonb)) as t(value)
                      where t.value = 'Force'
                    ) then 'force' else 'other' end`,
    }

    const result = await trx.rawQuery(
      `with decks as (
         select e.id as entry_id,
                ${GROUP_SQL[cut]} as grp,
                bool_and(${AT_CUT}) as at_cut,
                bool_and(${MADE_CUT}) as made_cut,
                max(${CUT_ODDS}) as cut_odds,
                count(*) filter (where m.opponent_entry_id is not null)::int as matches,
                count(*) filter (
                  where m.opponent_entry_id is not null and m.winner = 'player'
                )::int as wins,
                count(*) filter (
                  where m.opponent_entry_id is not null and m.winner = 'draw'
                )::int as draws
         ${FROM_PLAYER}
         where ${KNOWN}${scope.sql}
         group by 1, 2
       )
       select grp,
              count(*)::int as entries,
              count(*) filter (where at_cut)::int as "cutEntries",
              count(*) filter (where at_cut and made_cut)::int as "cutMade",
              coalesce(sum(cut_odds) filter (where at_cut), 0)::float8 as "cutExpected",
              coalesce(sum(matches), 0)::int as matches,
              coalesce(sum(wins), 0)::int as wins,
              coalesce(sum(draws), 0)::int as draws
       from decks
       group by grp`,
      scope.bindings
    )

    const rows = result.rows as Record<string, unknown>[]
    const entries = rows.reduce((total, row) => total + Number(row.entries), 0)
    const cutOf = (row: Record<string, unknown>): CutRecord => ({
      entries: Number(row.cutEntries),
      made: Number(row.cutMade),
      expected: Number(row.cutExpected),
    })
    const strength = cutStrength(rows.map(cutOf))

    // Declared order, existing groups only: a set with no splash base has no splash row.
    const groups: SplitGroup[] = CUT_GROUPS[cut].flatMap((key) => {
      const row = rows.find((candidate) => candidate.grp === key)
      if (!row) return []

      const count = Number(row.entries)
      const matches = Number(row.matches)

      return [
        {
          key,
          entries: count,
          share: round2((count / entries) * 100),
          conversionLift: conversionFields(cutOf(row), strength).conversionLift,
          matches,
          winPercentage: round2(rate(Number(row.wins ?? 0), Number(row.draws ?? 0), matches) * 100),
        },
      ]
    })

    return { cut, groups, entries }
  }

  /**
   * Archetypes per period. Which decks and in what order come from getDeckScores over the
   * whole range, so the decks of the moment come first. Share is per period.
   * Win rate is shrunk, since most periods are too thin to read raw; the raw rate rides along.
   */
  async getDeckTrend(
    filters: ListFilter[] = [],
    bucket: TrendBucket = 'week',
    limit: number | null = null
  ): Promise<TrendReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    // Whitelisted, not bound: date_trunc's field is a keyword. Its weeks start on Monday,
    // which is why #constants/weeks does too: every page must draw a week's edges alike.
    const unit = TREND_BUCKETS.includes(bucket) ? bucket : 'week'

    // The period in progress is left out: half-imported, it reads as a collapse on every chart.
    const periodSql = `to_char(date_trunc('${unit}', t."date"), 'YYYY-MM-DD')`
    const result = await trx.rawQuery(
      `select ${periodSql} as bucket,
              ${LEADER} as leader,
              ${BASE} as base,
              ${ASPECT} as aspect,
              count(distinct e.id)::int as decks,
              count(*) filter (where m.opponent_entry_id is not null)::int as matches,
              count(*) filter (
                where m.opponent_entry_id is not null and m.winner = 'player'
              )::int as wins,
              count(*) filter (
                where m.opponent_entry_id is not null and m.winner = 'draw'
              )::int as draws
       ${FROM_PLAYER}
       where ${KNOWN} and t."date" is not null
         and t."date" < date_trunc('${unit}', current_date)${scope.sql}
       group by 1, 2, 3, 4`,
      scope.bindings
    )
    const cuts = await this.cutRecords(scope, [periodSql, LEADER, BASE])

    type Row = {
      bucket: string
      decks: number
      wins: number
      draws: number
      matches: number
      cut: CutRecord
    }
    const byArchetype = new Map<string, Map<string, Row>>()
    const bucketTotals = new Map<string, number>()
    const buckets = new Set<string>()

    for (const raw of result.rows as Record<string, unknown>[]) {
      const period = String(raw.bucket)
      const decks = Number(raw.decks ?? 0)

      buckets.add(period)
      bucketTotals.set(period, (bucketTotals.get(period) ?? 0) + decks)

      const key = archetypeKey(String(raw.leader), String(raw.base))
      const periods = byArchetype.get(key) ?? new Map<string, Row>()
      periods.set(period, {
        bucket: period,
        decks,
        wins: Number(raw.wins ?? 0),
        draws: Number(raw.draws ?? 0),
        matches: Number(raw.matches ?? 0),
        cut: cuts.get(groupKey([period, String(raw.leader), String(raw.base)])) ?? NO_CUT,
      })
      byArchetype.set(key, periods)
    }

    const ordered = [...buckets].sort()
    // One prior over every archetype-period: a single period cannot show how far decks spread.
    const periodPrior = shrinkage(
      [...byArchetype.values()].flatMap((periods) =>
        [...periods.values()]
          .filter((row) => row.matches > 0)
          .map((row) => ({ successes: row.wins + row.draws / 2, trials: row.matches }))
      )
    )
    // A pull of its own: conversion rests on far fewer samples than win rate, and one
    // prior would over-smooth one and under-smooth the other.
    const cutPull = cutStrength(
      [...byArchetype.values()].flatMap((periods) => [...periods.values()].map((row) => row.cut))
    )
    const scores = await this.getDeckScores(filters)
    const ranked = limit === null ? scores : scores.slice(0, Math.max(1, Math.trunc(limit)))

    const decks: DeckTrend[] = ranked.map((score) => {
      const periods = byArchetype.get(archetypeKey(score.leader, score.base))
      const played = [...(periods?.values() ?? [])]
      played.sort((a, b) => a.bucket.localeCompare(b.bucket))

      return {
        leader: score.leader,
        base: score.base,
        aspect: score.aspect,
        // Only the periods it was played in. Most decks live for a few weeks, and over the
        // whole archive the empty ones were nine tenths of a 31 MB answer.
        points: played.map((row) => ({
          bucket: row.bucket,
          decks: row.decks,
          matches: row.matches,
          metaPercentage: round2((row.decks / bucketTotals.get(row.bucket)!) * 100),
          winPercentage:
            row.matches > 0
              ? round2(shrink(row.wins + row.draws / 2, row.matches, periodPrior) * 100)
              : null,
          rawWinPercentage:
            row.matches > 0 ? round2(rate(row.wins, row.draws, row.matches) * 100) : null,
          ...conversionFields(row.cut, cutPull),
        })),
      }
    })

    return { bucket: unit, buckets: ordered, decks }
  }

  /**
   * Archetype versus archetype, from both stored sides of each match, so the matrix
   * mirrors. `limit` keeps only the most played; the default is the whole matrix.
   */
  async getMatchups(
    limit: number | null = null,
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<MatchupReport> {
    const field = await this.scoreDecks(filters, dimension)

    // The cut applies to both sides here: cut rows against uncut columns would stop the
    // matrix mirroring, and the mirror is how a reader checks a cell. Without a cut the
    // ranking has already read these very pairs.
    const isCut = entryScope(filters).sql !== ''
    const pairs = isCut
      ? await this.pairRecords(filters, dimension, { cutOpponents: true })
      : field.model.pairs

    const decks = decksWithMostMatches(matrixDecks(pairs, field), limit)
    return { archetypes: decks, cells: matrixCells(pairs, decks, field) }
  }

  /**
   * An archetype's best pilots and palmarès. Top 8s and titles count only at events big
   * enough to have a cut, and an event still being played counts for neither.
   */
  async getArchetypePilots(
    leader: string,
    base: string,
    filters: ListFilter[] = [],
    limit = PILOT_LIMIT
  ): Promise<ArchetypePilotsReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    const lists = `with lists as (
         select e.id, e.player_id, e."rank", t.finished,
                (${PALMARES_EVENT}) as cut,
                count(m.id) filter (where m.opponent_entry_id is not null)::int as matches,
                count(m.id) filter (
                  where m.opponent_entry_id is not null and m.winner = 'player'
                )::int as wins,
                count(m.id) filter (
                  where m.opponent_entry_id is not null and m.winner = 'draw'
                )::int as draws
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         left join matches m on m.entry_id = e.id
         where ${LEADER} = :leader and ${BASE} = :base${scope.sql}
         group by e.id, t.id
       )`

    const [pilots, totals] = [
      await trx.rawQuery(
        `${lists}
         select p.id as "playerId", p.name,
                count(*)::int as entries,
                coalesce(sum(l.matches), 0)::int as matches,
                coalesce(sum(l.wins), 0)::int as wins,
                coalesce(sum(l.draws), 0)::int as draws,
                count(*) filter (where l.cut and l."rank" <= ${TOP_EIGHT})::int as top8,
                count(*) filter (where l.cut and l."rank" = 1)::int as titles,
                min(l."rank") filter (where l.finished) as "bestRank"
         from lists l
         join players p on p.id = l.player_id
         group by p.id, p.name
         order by titles desc, top8 desc, wins desc, entries desc, p.name
         limit ${Math.max(1, Math.trunc(limit))}`,
        { leader, base, ...scope.bindings }
      ),
      await trx.rawQuery(
        `${lists}
         select count(*) filter (where cut and "rank" <= ${TOP_EIGHT})::int as top8,
                count(*) filter (where cut and "rank" = 1)::int as titles
         from lists`,
        { leader, base, ...scope.bindings }
      ),
    ]

    const top8 = Number(totals.rows[0]?.top8 ?? 0)
    const titles = Number(totals.rows[0]?.titles ?? 0)

    return {
      pilots: (pilots.rows as Record<string, unknown>[]).map((row) => {
        const matches = Number(row.matches ?? 0)
        const wins = Number(row.wins ?? 0)
        const draws = Number(row.draws ?? 0)
        return {
          playerId: Number(row.playerId),
          name: String(row.name),
          entries: Number(row.entries ?? 0),
          matches,
          wins,
          draws,
          losses: matches - wins - draws,
          top8: Number(row.top8 ?? 0),
          titles: Number(row.titles ?? 0),
          bestRank: row.bestRank === null ? null : Number(row.bestRank),
        }
      }),
      top8,
      titles,
      titleConversion: top8 > 0 ? round2((titles / top8) * 100) : null,
    }
  }

  /** One row of the matrix, for an archetype page; the caller sets the minimum matches. */
  async getDeckMatchups(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<DeckMatchup[]> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(
      tournamentScope(filters),
      entryScope(filters),
      entryScope(filters, 'oe')
    )

    const result = await trx.rawQuery(
      `select ${OPP_LEADER} as leader,
              ${OPP_BASE} as base,
              ${OPP_ASPECT} as aspect,
              count(*)::int as matches,
              count(*) filter (where m.winner = 'player')::int as wins,
              count(*) filter (where m.winner = 'opponent')::int as losses,
              count(*) filter (where m.winner = 'draw')::int as draws,
              coalesce(sum(m.wins), 0)::int as "gameWins",
              coalesce(sum(m.losses), 0)::int as "gameLosses",
              coalesce(sum(m.draws), 0)::int as "gameDraws"
       ${FROM_BOTH}
       where ${KNOWN} and ${OPP_KNOWN}
         and ${LEADER} = :leader and ${BASE} = :base${scope.sql}
       group by 1, 2, 3
       order by matches desc`,
      { leader, base, ...scope.bindings }
    )

    const { scores, model, ownRate } = await this.scoreDecks(filters)
    const shareOf = new Map(scores.map((s) => [archetypeKey(s.leader, s.base), s.metaPercentage]))
    const player = archetypeKey(leader, base)
    const own = ownRate.get(player) ?? 0.5

    return (result.rows as Record<string, unknown>[]).map((row) => {
      const matches = Number(row.matches)
      const draws = Number(row.draws)
      const pair = { player, matches, successes: Number(row.wins) + draws / 2 }
      return {
        share: shareOf.get(archetypeKey(String(row.leader), String(row.base))) ?? 0,
        expected: round2(matchupExpectation(model, pair, own) * 100),
        leader: String(row.leader),
        base: String(row.base),
        aspect: String(row.aspect ?? ''),
        label: [String(row.leader), String(row.base)].filter(Boolean).join(' · ') || UNKNOWN_LABEL,
        matches,
        wins: Number(row.wins),
        losses: Number(row.losses),
        draws,
        winPercentage: round2(rate(Number(row.wins), draws, matches) * 100),
        ...gameRecord(row),
      }
    })
  }

  /**
   * The latest set an archetype has countable lists in, ignoring the set filter: a list
   * from an older meta has nothing to compare against in the newest set alone.
   */
  async getLatestSetFor(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<string | null> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(
      tournamentScope(filters.filter((filter) => filter.field !== 'set')),
      entryScope(filters)
    )
    const result = await trx.rawQuery(
      `select t.set
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where ${LEADER} = :leader and ${BASE} = :base and t.set is not null
         and ${COUNTABLE_DECK}${scope.sql}
       group by t.set
       order by max(t.date) desc
       limit 1`,
      { leader, base, ...scope.bindings }
    )
    const row = (result.rows as { set: string }[])[0]
    return row?.set ?? null
  }

  /**
   * The commonest leader and base printings among the archetype's lists: an archetype
   * names a base by aspect, but a decklist has to name one card.
   */
  async getArchetypePrintings(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<{ leaderCardId: number | null; baseCardId: number | null }> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    const result = await trx.rawQuery(
      `select mode() within group (order by e.leader_card_id)
                filter (where e.leader_card_id is not null) as leader_card_id,
              mode() within group (order by e.base_card_id)
                filter (where e.base_card_id is not null) as base_card_id
       from entries e
       join tournaments t on t.id = e.tournament_id
       left join cards lc on lc.id = e.leader_card_id
       left join cards bc on bc.id = e.base_card_id
       where ${LEADER} = :leader and ${BASE} = :base${scope.sql}`,
      { leader, base, ...scope.bindings }
    )

    const row = (result.rows as Record<string, unknown>[])[0] ?? {}
    const id = (value: unknown) => (value === null || value === undefined ? null : Number(value))
    return { leaderCardId: id(row.leader_card_id), baseCardId: id(row.base_card_id) }
  }

  /**
   * Per-card win rate inside one archetype, split by copies in main and side. Only over
   * countable lists, baseline included: the page divides by the baseline's decks, so
   * both must be the same population.
   */
  async getDeckCards(
    leader: string,
    base: string,
    filters: ListFilter[] = [],
    opponent: { leader: string; base: string } | null = null,
    { excludeEntry = null }: { excludeEntry?: number | null } = {}
  ): Promise<DeckCardsReport> {
    const trx = transactionService.getTransaction()

    // Against one opponent, baseline, splits and without-groups all come from the same
    // matches, with the opponent scoped as in getDeckMatchups. Cards count games, not
    // matches: a 2-1 is one match and three games.
    const scope = opponent
      ? mergeScopes(tournamentScope(filters), entryScope(filters), entryScope(filters, 'oe'))
      : mergeScopes(tournamentScope(filters), entryScope(filters))

    const FROM = opponent ? FROM_BOTH : FROM_PLAYER
    const AGAINST =
      (opponent
        ? ` and ${OPP_KNOWN} and ${OPP_LEADER} = :oppLeader and ${OPP_BASE} = :oppBase`
        : '') + (excludeEntry === null ? '' : ` and e.id <> :excludeEntry`)

    const bindings = {
      leader,
      base,
      ...(opponent ? { oppLeader: opponent.leader, oppBase: opponent.base } : {}),
      ...(excludeEntry === null ? {} : { excludeEntry }),
      ...scope.bindings,
    }

    // Byes excluded, as in the scores: their free game wins belong to the bracket.
    const PLAYED = `m.opponent_entry_id is not null`

    const baselineResult = await trx.rawQuery(
      `select max(${ASPECT}) as aspect,
              count(distinct e.id)::int as decks,
              count(*) filter (where ${PLAYED})::int as matches,
              coalesce(sum(m.wins + m.losses + m.draws) filter (where ${PLAYED}), 0)::int as games,
              coalesce(sum(m.wins) filter (where ${PLAYED}), 0)::int as wins,
              coalesce(sum(m.draws) filter (where ${PLAYED}), 0)::int as draws
       ${FROM}
       where ${LEADER} = :leader and ${BASE} = :base
         and ${COUNTABLE_DECK}${AGAINST}${scope.sql}`,
      bindings
    )

    const baselineRow = (baselineResult.rows as Record<string, unknown>[])[0]
    const baselineGames = Number(baselineRow?.games ?? 0)
    const baselineWins = Number(baselineRow?.wins ?? 0)
    const baselineDraws = Number(baselineRow?.draws ?? 0)
    const baseline = {
      decks: Number(baselineRow?.decks ?? 0),
      matches: Number(baselineRow?.matches ?? 0),
      games: baselineGames,
      winPercentage: round2(rate(baselineWins, baselineDraws, baselineGames) * 100),
    }

    // Collapsed per entry first, so an entry counts once per card, not once per match.
    const ENTRY_STATS = `arch as (
         select e.id as entry_id, m.wins, m.losses, m.draws
         ${FROM}
         where ${LEADER} = :leader and ${BASE} = :base and ${PLAYED}
           and ${COUNTABLE_DECK}${AGAINST}${scope.sql}
       ),
       entry_stats as (
         select entry_id,
                count(*) as matches,
                sum(wins) as wins,
                sum(draws) as draws,
                sum(wins + losses + draws) as games
         from arch
         group by entry_id
       )`

    const rows = await trx.rawQuery(
      `with ${ENTRY_STATS}
       select dc.name,
              dc.zone,
              dc.quantity,
              count(distinct dc.entry_id)::int as decks,
              sum(es.matches)::int as matches,
              sum(es.games)::int as games,
              sum(es.wins)::int as wins,
              sum(es.draws)::int as draws
       from deck_cards dc
       join entry_stats es on es.entry_id = dc.entry_id
       group by dc.name, dc.zone, dc.quantity
       having sum(es.games) > 0
       order by dc.name, dc.zone, dc.quantity`,
      bindings
    )

    const byCard = new Map<string, DeckCardStats>()

    for (const row of rows.rows as Record<string, unknown>[]) {
      const name = String(row.name)
      const games = Number(row.games)
      const card = byCard.get(name) ?? {
        name,
        aspects: [],
        decks: 0,
        copies: [],
        zones: [],
        without: null,
        lift: null,
      }
      card.copies.push({
        zone: row.zone === 'side' ? 'side' : 'main',
        quantity: Number(row.quantity),
        decks: Number(row.decks),
        matches: Number(row.matches),
        games,
        winPercentage: round2(rate(Number(row.wins), Number(row.draws), games) * 100),
      })
      byCard.set(name, card)
    }

    // An entry can hold a card in both zones, so the distinct total is taken separately.
    const totals = await trx.rawQuery(
      `with ${ENTRY_STATS},
       card_entries as (
         select distinct dc.name, dc.entry_id
         from deck_cards dc
         join entry_stats es on es.entry_id = dc.entry_id
       )
       select ce.name,
              count(*)::int as decks,
              sum(es.matches)::int as matches,
              sum(es.games)::int as games,
              sum(es.wins)::int as wins,
              sum(es.draws)::int as draws
       from card_entries ce
       join entry_stats es on es.entry_id = ce.entry_id
       group by ce.name`,
      bindings
    )

    // Without = baseline minus with: every entry either has the card or not.
    for (const row of totals.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      if (!card) continue
      card.decks = Number(row.decks)

      const games = baselineGames - Number(row.games)
      card.without =
        games > 0
          ? {
              decks: baseline.decks - card.decks,
              matches: baseline.matches - Number(row.matches),
              games,
              winPercentage: round2(
                rate(baselineWins - Number(row.wins), baselineDraws - Number(row.draws), games) *
                  100
              ),
            }
          : null
    }

    // The same subtraction per zone. A list with the card in both zones is in both
    // "with" groups, so each zone reads on its own.
    const zoneTotals = await trx.rawQuery(
      `with ${ENTRY_STATS},
       card_zone_entries as (
         select distinct dc.name, dc.zone, dc.entry_id
         from deck_cards dc
         join entry_stats es on es.entry_id = dc.entry_id
       )
       select cze.name,
              cze.zone,
              count(*)::int as decks,
              sum(es.matches)::int as matches,
              sum(es.games)::int as games,
              sum(es.wins)::int as wins,
              sum(es.draws)::int as draws
       from card_zone_entries cze
       join entry_stats es on es.entry_id = cze.entry_id
       group by cze.name, cze.zone`,
      bindings
    )

    for (const row of zoneTotals.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      if (!card) continue

      const games = Number(row.games)
      const withoutGames = baselineGames - games
      card.zones.push({
        zone: row.zone === 'side' ? 'side' : 'main',
        decks: Number(row.decks),
        matches: Number(row.matches),
        games,
        winPercentage: round2(rate(Number(row.wins), Number(row.draws), games) * 100),
        without:
          withoutGames > 0
            ? {
                decks: baseline.decks - Number(row.decks),
                matches: baseline.matches - Number(row.matches),
                games: withoutGames,
                winPercentage: round2(
                  rate(
                    baselineWins - Number(row.wins),
                    baselineDraws - Number(row.draws),
                    withoutGames
                  ) * 100
                ),
              }
            : null,
      })
    }

    // Separate query: joining the catalog above would multiply the rows of a name two
    // printings share. A name the catalog never matched has no aspects.
    const aspects = await trx.rawQuery(
      `with ${ENTRY_STATS}
       select dc.name, max(c.aspects::text) as aspects
       from deck_cards dc
       join entry_stats es on es.entry_id = dc.entry_id
       join cards c on c.id = dc.card_id
       group by dc.name`,
      bindings
    )

    for (const row of aspects.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      if (!card) continue

      const parsed: unknown = JSON.parse(String(row.aspects ?? '[]'))
      card.aspects = Array.isArray(parsed) ? parsed.map(String) : []
    }

    await this.attachLift(byCard, baseline.decks, leader, base, filters)

    const cards = [...byCard.values()].sort(
      (a, b) => b.decks - a.decks || a.name.localeCompare(b.name)
    )

    return { leader, base, aspect: String(baselineRow?.aspect ?? ''), opponent, baseline, cards }
  }

  /**
   * Lift: main-deck inclusion here over inclusion among all countable lists on the same
   * leader aspects, this archetype included. A ratio, not a difference, as EDHREC moved
   * to: the difference was asymmetric and blew up on cards most decks run.
   */
  private async attachLift(
    byCard: Map<string, DeckCardStats>,
    archetypeDecks: number,
    leader: string,
    base: string,
    filters: ListFilter[]
  ): Promise<void> {
    if (archetypeDecks === 0) return
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const leaderAspects = `array_to_string(
      array(select jsonb_array_elements_text(lc.aspects) order by 1), ' ')`

    const result = await trx.rawQuery(
      `with colours as (
         select ${leaderAspects} as aspects
         from entries e
         join tournaments t on t.id = e.tournament_id
         join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where ${LEADER} = :leader and ${BASE} = :base${scope.sql}
         limit 1
       ),
       field as (
         select e.id
         from entries e
         join tournaments t on t.id = e.tournament_id
         join cards lc on lc.id = e.leader_card_id
         where ${COUNTABLE_DECK}
           and ${leaderAspects} = (select aspects from colours)${scope.sql}
       )
       select dc.name,
              count(distinct dc.entry_id)::int as decks,
              (select count(*) from field)::int as total
       from deck_cards dc
       join field f on f.id = dc.entry_id
       where dc.zone = 'main'
       group by dc.name`,
      { leader, base, ...scope.bindings }
    )

    for (const row of result.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      const total = Number(row.total ?? 0)
      const decks = Number(row.decks ?? 0)
      const main = card?.zones.find((zone) => zone.zone === 'main')
      if (!card || !main || total === 0 || decks === 0) continue
      card.lift = round2(main.decks / archetypeDecks / (decks / total))
    }
  }

  /**
   * One card and every archetype running it, matched on the resolved card_id. Main deck
   * only: a sideboard three-of is a plan against one matchup, and averaging it in would
   * report a copy count no decklist contains.
   */
  async getCardMeta(cardId: number, filters: ListFilter[] = []): Promise<CardMetaReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const bindings = { cardId, ...scope.bindings }

    // The unfoiled printing, which is the one a decklist is costed at.
    const card = await trx.rawQuery(
      `select c.id, c.name, c.subtitle,
              p.source, p.currency, p.low, p.mid, p.market,
              to_char(p.fetched_at, 'YYYY-MM-DD') as "fetchedAt"
       from cards c
       left join card_prices p on p.card_id = c.id and p.variant = :variant
       where c.id = :cardId
       limit 1`,
      // The constant, not a literal: a stale 'Normal' here once priced no card at all.
      { cardId, variant: DEFAULT_VARIANT }
    )
    const cardRow = (card.rows as Record<string, unknown>[])[0]
    if (!cardRow) throw new Error(`No card with id ${cardId}`)

    // Collapsed per entry first, so an entry is one deck here, not one per match.
    const result = await trx.rawQuery(
      `with entry_stats as (
         select e.id as entry_id,
                ${LEADER} as leader,
                ${BASE} as base,
                ${ASPECT} as aspect,
                bool_and(${AT_CUT}) as at_cut,
                bool_and(${MADE_CUT}) as made_cut,
                max(${CUT_ODDS}) as odds,
                count(*) filter (where m.opponent_entry_id is not null)::int as matches,
                coalesce(sum(m.wins), 0)::int as wins,
                coalesce(sum(m.wins + m.losses + m.draws), 0)::int as games
         ${FROM_PLAYER}
         where ${KNOWN} and ${COUNTABLE_DECK}${scope.sql}
         group by 1, 2, 3, 4
       ),
       running as (
         select dc.entry_id, sum(dc.quantity)::int as copies
         from deck_cards dc
         where dc.card_id = :cardId and dc.zone = 'main'
         group by dc.entry_id
       )
       select s.leader,
              s.base,
              s.aspect,
              count(*)::int as "archetypeDecks",
              count(r.entry_id)::int as decks,
              coalesce(avg(r.copies), 0)::float8 as "averageCopies",
              count(*) filter (where r.copies >= ${MAX_COPIES})::int as "playsetDecks",
              coalesce(sum(s.matches) filter (where r.entry_id is not null), 0)::int as matches,
              coalesce(sum(s.games) filter (where r.entry_id is not null), 0)::int as games,
              coalesce(sum(s.wins) filter (where r.entry_id is not null), 0)::int as wins,
              coalesce(sum(s.games) filter (where r.entry_id is null), 0)::int as "gamesWithout",
              coalesce(sum(s.wins) filter (where r.entry_id is null), 0)::int as "winsWithout",
              count(*) filter (where s.at_cut)::int as "cutEntries",
              count(*) filter (where s.at_cut and s.made_cut)::int as "cutMade",
              coalesce(sum(s.odds) filter (where s.at_cut), 0)::float8 as "cutExpected",
              count(*) filter (where r.entry_id is not null and s.at_cut)::int as "cutEntriesWith",
              count(*) filter (
                where r.entry_id is not null and s.at_cut and s.made_cut
              )::int as "cutMadeWith",
              coalesce(
                sum(s.odds) filter (where r.entry_id is not null and s.at_cut), 0
              )::float8 as "cutExpectedWith"
       from entry_stats s
       left join running r on r.entry_id = s.entry_id
       group by 1, 2, 3`,
      bindings
    )

    const rows = result.rows as Record<string, unknown>[]

    // Every archetype, running the card or not: together they are the reach's denominator.
    const totalDecks = rows.reduce((sum, row) => sum + Number(row.archetypeDecks ?? 0), 0)
    const running = rows.filter((row) => Number(row.decks ?? 0) > 0)
    const decks = running.reduce((sum, row) => sum + Number(row.decks ?? 0), 0)

    const archetypes: CardArchetypeUsage[] = running
      .map((row) => {
        const withDecks = Number(row.decks ?? 0)
        const archetypeDecks = Number(row.archetypeDecks ?? 0)
        const games = Number(row.games ?? 0)
        const gamesWithout = Number(row.gamesWithout ?? 0)
        const winPercentage = games > 0 ? (Number(row.wins ?? 0) / games) * 100 : 0
        const withoutWinPercentage =
          gamesWithout > 0 ? (Number(row.winsWithout ?? 0) / gamesWithout) * 100 : null

        return {
          leader: String(row.leader),
          base: String(row.base),
          aspect: String(row.aspect ?? ''),
          decks: withDecks,
          archetypeDecks,
          inclusion: archetypeDecks > 0 ? round2((withDecks / archetypeDecks) * 100) : 0,
          averageCopies: round2(Number(row.averageCopies ?? 0)),
          matches: Number(row.matches ?? 0),
          games,
          winPercentage: round2(winPercentage),
          withoutWinPercentage: withoutWinPercentage === null ? null : round2(withoutWinPercentage),
          delta:
            withoutWinPercentage === null ? null : round2(winPercentage - withoutWinPercentage),
        }
      })
      .sort((a, b) => b.decks - a.decks || a.leader.localeCompare(b.leader))

    const subtitle = cardRow.subtitle ? ` | ${String(cardRow.subtitle)}` : ''

    const eurRate = await new CurrencyManager().rate()

    return {
      cardId,
      name: `${String(cardRow.name)}${subtitle}`,
      price: priceSummary(cardRow, eurRate),
      priceTrend: await this.getPriceTrend(cardId, eurRate),
      decks,
      totalDecks,
      inclusion: totalDecks > 0 ? round2((decks / totalDecks) * 100) : 0,
      summary: cardSummary(rows, archetypes, decks),
      trend: await this.getCardTrend(cardId, scope),
      archetypes,
    }
  }

  /**
   * The event's archetypes, each share against its share over every event of the same set
   * and format. Win rate stays raw: a few rounds give nothing to shrink toward.
   */
  async getTournamentDecks(tournamentId: number): Promise<TournamentDecksReport> {
    const trx = transactionService.getTransaction()

    const event = await trx.rawQuery(`select "set", format from tournaments where id = :id`, {
      id: tournamentId,
    })
    const row = (event.rows as Record<string, unknown>[])[0]
    if (!row) throw new Error(`No tournament with id ${tournamentId}`)

    const set = (row.set as string | null) ?? null
    const format = (row.format as string | null) ?? null

    // Entries lead the join, so a deck dropped before round one still counts in the room.
    const result = await trx.rawQuery(
      `with here as (
         select e.id as entry_id, ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect,
                min(e."rank") as rank,
                count(m.id) filter (where m.opponent_entry_id is not null)::int as matches,
                count(m.id) filter (
                  where m.opponent_entry_id is not null and m.winner = 'player'
                )::int as wins,
                count(m.id) filter (
                  where m.opponent_entry_id is not null and m.winner = 'draw'
                )::int as draws
         from entries e
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         left join matches m on m.entry_id = e.id
         where e.tournament_id = :id and ${KNOWN}
         group by e.id, 2, 3, 4
       ),
       field as (
         select ${LEADER} as leader, ${BASE} as base, count(distinct e.id)::int as entries
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where ${KNOWN}
           and (:set = '' or t."set" = :set)
           and (:format = '' or t.format = :format)
         group by 1, 2
       )
       select h.leader, h.base, max(h.aspect) as aspect,
              count(*)::int as entries,
              min(h.rank)::int as best,
              coalesce(sum(h.matches), 0)::int as matches,
              coalesce(sum(h.wins), 0)::int as wins,
              coalesce(sum(h.draws), 0)::int as draws,
              max(f.entries)::int as "fieldEntries",
              (select count(*) from here)::int as "hereTotal",
              (select coalesce(sum(entries), 0) from field)::int as "fieldTotal"
       from here h
       left join field f on f.leader = h.leader and f.base = h.base
       group by h.leader, h.base`,
      // Empty strings rather than nulls; see getTournamentCards.
      { id: tournamentId, set: set ?? '', format: format ?? '' }
    )

    const rows = result.rows as Record<string, unknown>[]
    const entries = Number(rows[0]?.hereTotal ?? 0)
    const fieldEntries = Number(rows[0]?.fieldTotal ?? 0)

    const decks: TournamentDeck[] = rows
      .map((deck) => {
        const count = Number(deck.entries ?? 0)
        const share = entries > 0 ? round2((count / entries) * 100) : 0
        const inField = deck.fieldEntries === null ? null : Number(deck.fieldEntries)
        const fieldShare =
          inField === null || fieldEntries === 0 ? null : round2((inField / fieldEntries) * 100)
        const matches = Number(deck.matches ?? 0)
        const wins = Number(deck.wins ?? 0)
        const draws = Number(deck.draws ?? 0)

        return {
          leader: String(deck.leader),
          base: String(deck.base),
          aspect: String(deck.aspect ?? ''),
          entries: count,
          share,
          fieldShare,
          delta: fieldShare === null ? null : round2(share - fieldShare),
          matches,
          wins,
          draws,
          // A draw is half a win, as everywhere else on this site.
          winPercentage: matches > 0 ? round2(((wins + draws / 2) / matches) * 100) : null,
          best: deck.best === null ? null : Number(deck.best),
        }
      })
      .sort((a, b) => b.entries - a.entries || a.leader.localeCompare(b.leader))

    return { entries, fieldEntries, field: { set, format }, decks }
  }

  /**
   * The event's cards against the same set and format over every event, which decide
   * legality (mixing in Limited would flag the whole pool). The event stays in its own
   * baseline, or a large event would stand out against a field it largely is.
   */
  async getTournamentCards(
    tournamentId: number,
    limit = TOURNAMENT_CARD_LIMIT
  ): Promise<TournamentCardsReport> {
    const trx = transactionService.getTransaction()
    const size = Math.max(1, Math.trunc(limit))

    const event = await trx.rawQuery(`select "set", format from tournaments where id = :id`, {
      id: tournamentId,
    })
    const row = (event.rows as Record<string, unknown>[])[0]
    if (!row) throw new Error(`No tournament with id ${tournamentId}`)

    const set = (row.set as string | null) ?? null
    const format = (row.format as string | null) ?? null

    // Decks, not copies: a four-of is one deck. Average copies ride along, since one copy
    // and four are the same inclusion but not the same choice.
    const result = await trx.rawQuery(
      `with here as (
         select e.id
         from entries e
         where e.tournament_id = :id and ${COUNTABLE_DECK}
       ),
       field as (
         select e.id
         from entries e
         join tournaments t on t.id = e.tournament_id
         where ${COUNTABLE_DECK}
           and (:set = '' or t."set" = :set)
           and (:format = '' or t.format = :format)
       ),
       here_cards as (
         select dc.card_id, min(dc.name) as name,
                count(distinct dc.entry_id)::int as decks,
                avg(dc.quantity)::float8 as copies
         from deck_cards dc
         join here on here.id = dc.entry_id
         where dc.zone = 'main'
         group by dc.card_id
       ),
       field_cards as (
         select dc.card_id, count(distinct dc.entry_id)::int as decks
         from deck_cards dc
         join field on field.id = dc.entry_id
         where dc.zone = 'main'
         group by dc.card_id
       )
       select h.card_id as "cardId", h.name, h.decks, h.copies,
              f.decks as "fieldDecks",
              (select count(*) from here)::int as "hereTotal",
              (select count(*) from field)::int as "fieldTotal"
       from here_cards h
       left join field_cards f on f.card_id is not distinct from h.card_id`,
      // Empty strings, not nulls: a bound null would need casting on both sides to compare.
      { id: tournamentId, set: set ?? '', format: format ?? '' }
    )

    const rows = result.rows as Record<string, unknown>[]
    const decks = Number(rows[0]?.hereTotal ?? 0)
    const fieldDecks = Number(rows[0]?.fieldTotal ?? 0)

    const cards: TournamentCard[] = rows.map((card) => {
      const here = Number(card.decks ?? 0)
      const inField = card.fieldDecks === null ? null : Number(card.fieldDecks)
      const inclusion = decks > 0 ? round2((here / decks) * 100) : 0
      const fieldInclusion =
        inField === null || fieldDecks === 0 ? null : round2((inField / fieldDecks) * 100)

      return {
        cardId: card.cardId === null ? null : Number(card.cardId),
        name: String(card.name ?? ''),
        decks: here,
        inclusion,
        fieldInclusion,
        delta: fieldInclusion === null ? null : round2(inclusion - fieldInclusion),
        averageCopies: round2(Number(card.copies ?? 0)),
      }
    })

    // At least two decks and scaled to the event (as confidenceFloor on the frontend):
    // "a few decks" means different things at 600 players and at 14.
    const floor = Math.max(2, Math.ceil(decks * STAND_OUT_FLOOR))

    return {
      decks,
      fieldDecks,
      field: { set, format },
      mostPlayed: [...cards]
        .sort((a, b) => b.decks - a.decks || a.name.localeCompare(b.name))
        .slice(0, size),
      standOut: cards
        .filter((card) => card.delta !== null && card.decks >= floor)
        .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))
        .slice(0, size),
    }
  }

  /**
   * Dashboard shortlists for a reader with no card in mind yet: most played, best
   * performing, and price moves. Main deck and resolved card_id, as in getCardMeta.
   */
  async getCardHighlights(
    filters: ListFilter[] = [],
    limit = HIGHLIGHT_LIMIT
  ): Promise<CardHighlightsReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const size = Math.max(1, Math.trunc(limit))

    // Split by archetype, so the baseline is the card page's (same archetypes, without the
    // card); pooled, a card only the strongest archetype plays looked great. Entries are
    // collapsed and slots made distinct so no entry's games count twice.
    const result = await trx.rawQuery(
      `with entry_stats as (
         select e.id as entry_id,
                ${LEADER} as leader,
                ${BASE} as base,
                coalesce(sum(m.wins) filter (where m.opponent_entry_id is not null), 0)::int
                  as wins,
                coalesce(
                  sum(m.wins + m.losses + m.draws) filter (where m.opponent_entry_id is not null),
                  0
                )::int as games
         ${FROM_PLAYER}
         where ${KNOWN} and ${COUNTABLE_DECK}${scope.sql}
         group by 1, 2, 3
       ),
       archetypes as (
         select leader,
                base,
                count(*)::int as decks,
                coalesce(sum(games), 0)::int as games,
                coalesce(sum(wins), 0)::int as wins
         from entry_stats
         group by 1, 2
       ),
       slots as (
         /* Joined to entry_stats: reading every slot ever recorded took minutes. */
         select distinct dc.card_id, dc.entry_id
         from deck_cards dc
         join entry_stats es on es.entry_id = dc.entry_id
         where dc.card_id is not null and dc.zone = 'main'
       )
       select s.card_id as "cardId",
              c.name,
              c.subtitle,
              es.leader,
              es.base,
              count(*)::int as decks,
              coalesce(sum(es.games), 0)::int as games,
              coalesce(sum(es.wins), 0)::int as wins
       from slots s
       join entry_stats es on es.entry_id = s.entry_id
       join cards c on c.id = s.card_id
       group by s.card_id, c.name, c.subtitle, es.leader, es.base`,
      scope.bindings
    )

    const archetypeResult = await trx.rawQuery(
      `with entry_stats as (
         select e.id as entry_id,
                ${LEADER} as leader,
                ${BASE} as base,
                coalesce(sum(m.wins) filter (where m.opponent_entry_id is not null), 0)::int
                  as wins,
                coalesce(
                  sum(m.wins + m.losses + m.draws) filter (where m.opponent_entry_id is not null),
                  0
                )::int as games
         ${FROM_PLAYER}
         where ${KNOWN}${scope.sql}
         group by 1, 2, 3
       )
       select leader,
              base,
              count(*)::int as decks,
              coalesce(sum(games), 0)::int as games,
              coalesce(sum(wins), 0)::int as wins
       from entry_stats
       group by 1, 2`,
      scope.bindings
    )

    type ArchetypeTotals = { key: string; decks: number; games: number; wins: number }
    const archetypeTotals: ArchetypeTotals[] = (
      archetypeResult.rows as Record<string, unknown>[]
    ).map((row) => ({
      key: archetypeKey(String(row.leader), String(row.base)),
      decks: Number(row.decks ?? 0),
      games: Number(row.games ?? 0),
      wins: Number(row.wins ?? 0),
    }))
    const fieldDecks = archetypeTotals.reduce((sum, archetype) => sum + archetype.decks, 0)

    type CardUsage = {
      name: string
      decks: number
      games: number
      wins: number
      byArchetype: Map<string, { games: number; wins: number }>
    }
    const usage = new Map<number, CardUsage>()

    for (const raw of result.rows as Record<string, unknown>[]) {
      const cardId = Number(raw.cardId)
      const subtitle = raw.subtitle ? ` | ${String(raw.subtitle)}` : ''
      const card = usage.get(cardId) ?? {
        name: `${String(raw.name)}${subtitle}`,
        decks: 0,
        games: 0,
        wins: 0,
        byArchetype: new Map<string, { games: number; wins: number }>(),
      }
      const games = Number(raw.games ?? 0)
      const wins = Number(raw.wins ?? 0)

      card.decks += Number(raw.decks ?? 0)
      card.games += games
      card.wins += wins
      card.byArchetype.set(archetypeKey(String(raw.leader), String(raw.base)), { games, wins })
      usage.set(cardId, card)
    }

    // Decklists a card needs before its edge is ranked, from the scope; see minGamesToRead.
    const bar = minGamesToRead(
      [...usage.values()].map((card) => card.decks).filter((decks) => decks > 0)
    )

    const cards: (CardHighlight & { games: number })[] = [...usage.entries()].map(
      ([cardId, card]) => {
        const withoutRows = archetypeTotals.map((archetype) => {
          const played = card.byArchetype.get(archetype.key)
          return {
            games: played?.games ?? 0,
            gamesWithout: archetype.games - (played?.games ?? 0),
            winsWithout: archetype.wins - (played?.wins ?? 0),
          }
        })

        // The card page's baseline, computed the same way; see cardSummary.
        const withoutPrior = shrinkage(
          withoutRows.map((row) => ({ successes: row.winsWithout, trials: row.gamesWithout }))
        )
        const comparable = withoutRows.filter((row) => row.games > 0 && row.gamesWithout > 0)
        const weight = comparable.reduce((sum, row) => sum + row.games, 0)
        const withoutWinPercentage =
          weight > 0
            ? (comparable.reduce(
                (sum, row) =>
                  sum + row.games * shrink(row.winsWithout, row.gamesWithout, withoutPrior),
                0
              ) /
                weight) *
              100
            : null
        const winPercentage = card.games > 0 ? (card.wins / card.games) * 100 : 0

        return {
          cardId,
          name: card.name,
          decks: card.decks,
          games: card.games,
          inclusion: fieldDecks > 0 ? round2((card.decks / fieldDecks) * 100) : 0,
          winPercentage: round2(winPercentage),
          withoutWinPercentage: withoutWinPercentage === null ? null : round2(withoutWinPercentage),
          delta:
            withoutWinPercentage === null ? null : round2(winPercentage - withoutWinPercentage),
        }
      }
    )

    const strip = ({ games: _games, ...card }: CardHighlight & { games: number }) => card

    const mostPlayed = [...cards]
      .sort((a, b) => b.decks - a.decks || a.name.localeCompare(b.name))
      .slice(0, size)
      .map(strip)

    const bestPerforming = cards
      .filter((card) => card.decks >= bar && card.delta !== null)
      .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0) || b.decks - a.decks)
      .slice(0, size)
      .map(strip)

    const { risers, fallers } = await this.getPriceMoves(
      new Map(cards.map((card) => [card.cardId, card.name])),
      size
    )

    return {
      decks: fieldDecks,
      mostPlayed,
      bestPerforming,
      risers,
      fallers,
      priceWindowDays: PRICE_WINDOW_DAYS,
    }
  }

  /**
   * Fortnight price moves, only for cards somebody registered: a swing on a card nobody
   * plays is not meta news. The price floor keeps cent-level bulk off the top.
   */
  private async getPriceMoves(
    played: Map<number, string>,
    limit: number
  ): Promise<{ risers: CardPriceMove[]; fallers: CardPriceMove[] }> {
    if (played.size === 0) return { risers: [], fallers: [] }

    const trx = transactionService.getTransaction()
    const eurRate = await new CurrencyManager().rate()

    const result = await trx.rawQuery(
      `select card_id as "cardId",
              (array_agg(price order by day asc))[1] as "firstPrice",
              (array_agg(price order by day desc))[1] as "lastPrice",
              to_char(min(day), 'YYYY-MM-DD') as "from",
              to_char(max(day), 'YYYY-MM-DD') as "to"
       from (
         select card_id, day, coalesce(market, low) as price
         from card_price_points
         where variant = :variant
           and day >= current_date - :days::int
           and coalesce(market, low) is not null
       ) points
       where card_id = any(:ids::int[])
       group by card_id
       having min(day) < max(day)`,
      { variant: DEFAULT_VARIANT, days: PRICE_WINDOW_DAYS, ids: [...played.keys()] }
    )

    // One rate for both ends, so the move is the card's, not the euro's; see CurrencyManager.
    const convert = (value: number) => (eurRate === null ? value : value * eurRate)

    const moves = (result.rows as Record<string, unknown>[])
      .map((row) => {
        const previous = Number(row.firstPrice)
        const price = Number(row.lastPrice)
        return {
          cardId: Number(row.cardId),
          name: played.get(Number(row.cardId)) ?? '',
          currency: eurRate === null ? PRICE_SOURCE_CURRENCY.tcgplayer : DISPLAY_CURRENCY,
          price: round2(convert(price)),
          previous: round2(convert(previous)),
          changePercentage: round2(((price - previous) / previous) * 100),
          from: String(row.from),
          to: String(row.to),
          floor: previous,
          ratio: previous > 0 ? price / previous : Number.NaN,
        }
      })
      .filter(
        (move) =>
          move.floor >= PRICE_FLOOR &&
          Number.isFinite(move.ratio) &&
          move.ratio <= PRICE_MAX_RATIO &&
          move.ratio >= 1 / PRICE_MAX_RATIO
      )
      .map(({ floor: _floor, ratio: _ratio, ...move }) => move)

    const sorted = [...moves].sort((a, b) => b.changePercentage - a.changePercentage)

    return {
      risers: sorted.filter((move) => move.changePercentage > 0).slice(0, limit),
      fallers: sorted
        .filter((move) => move.changePercentage < 0)
        .slice(-limit)
        .reverse(),
    }
  }

  /** Ignores tournament filters: a price is a fact about the market on a day. */
  private async getPriceTrend(cardId: number, eurRate: number | null): Promise<CardPriceTrend> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select to_char(day, 'YYYY-MM-DD') as day, coalesce(market, low) as price
       from card_price_points
       where card_id = :cardId and variant = :variant
       order by day`,
      { cardId, variant: DEFAULT_VARIANT }
    )

    const rows = result.rows as Record<string, unknown>[]
    // One rate for the whole line; see CurrencyManager.
    return {
      days: rows.map((row) => String(row.day)),
      prices: rows.map((row) => {
        const price = row.price === null ? null : Number(row.price)
        return price === null || eurRate === null ? price : round2(price * eurRate)
      }),
    }
  }

  /** Weekly inclusion over the whole field: per archetype, a week has too few decks. */
  private async getCardTrend(cardId: number, scope: SqlScope): Promise<CardTrend> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `with entry_stats as (
         select distinct e.id as entry_id,
                ${weekStartSql('t."date"')} as bucket
         ${FROM_PLAYER}
         where ${KNOWN} and t."date" is not null and ${COUNTABLE_DECK}${scope.sql}
       )
       select s.bucket,
              count(*)::int as decks,
              count(r.entry_id)::int as "withCard"
       from entry_stats s
       left join (
         select distinct dc.entry_id
         from deck_cards dc
         where dc.card_id = :cardId and dc.zone = 'main'
       ) r on r.entry_id = s.entry_id
       group by 1
       order by 1`,
      { cardId, ...scope.bindings }
    )

    const rows = result.rows as Record<string, unknown>[]

    return {
      buckets: rows.map((row) => String(row.bucket)),
      inclusion: rows.map((row) => {
        const total = Number(row.decks ?? 0)
        return total > 0 ? round2((Number(row.withCard ?? 0) / total) * 100) : null
      }),
    }
  }

  /** Tournament filters only: a cut narrows the decks counted, not which events were imported. */
  async getCoverage(filters: ListFilter[] = []): Promise<CoverageReport> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)

    // Lateral join: both counts come from one pass over an event's entries.
    const totals = await trx.rawQuery(
      `select count(*)::int as tournaments,
              count(*) filter (where s.entries > 0)::int as "withStandings",
              coalesce(sum(t.players), 0)::int as players,
              coalesce(sum(s.entries), 0)::int as entries,
              coalesce(sum(s."withDeck"), 0)::int as "entriesWithDeck",
              coalesce(sum(s.partial), 0)::int as "entriesPartial",
              coalesce(sum(s.invalid), 0)::int as "entriesInvalid",
              coalesce(sum(s.unpublished), 0)::int as "entriesUnpublished",
              to_char(min(t.date), 'YYYY-MM-DD') as "firstDate",
              to_char(max(t.date), 'YYYY-MM-DD') as "lastDate"
       from tournaments t
       join lateral (
         select count(*)::int as entries,
                count(*) filter (
                  where exists (
                    select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main'
                  )
                )::int as "withDeck",
                /* Kept apart: the player, melee and our reader each own one of the three. */
                count(*) filter (where e.deck_state = 'partial')::int as partial,
                count(*) filter (where e.deck_state = 'invalid')::int as invalid,
                count(*) filter (
                  where e.deck_state = 'absent' and coalesce(e.decklist_url, '') = ''
                )::int as unpublished
         from entries e
         where e.tournament_id = t.id
       ) s on true
       where true${scope.sql}`,
      scope.bindings
    )

    const missing = await trx.rawQuery(
      `select t.id, t.type, t.location, t.country, t.players,
              to_char(t.date, 'YYYY-MM-DD') as date,
              o.name as organizer
       from tournaments t
       left join organizers o on o.id = t.organizer_id
       where not exists (select 1 from entries e where e.tournament_id = t.id)${scope.sql}
       order by t.date desc, t.players desc
       limit ${MISSING_LIMIT + 1}`,
      scope.bindings
    )

    const weeks = await trx.rawQuery(
      `select ${weekStartSql('t.date')} as week,
              count(*)::int as tournaments,
              count(*) filter (
                where exists (select 1 from entries e where e.tournament_id = t.id)
              )::int as "withStandings"
       from tournaments t
       where true${scope.sql}
       group by 1
       order by 1 desc
       limit ${WEEK_LIMIT}`,
      scope.bindings
    )

    // The class name, not the label: completed runs are written by the job itself; the
    // dispatch row carries the label and stays queued.
    const imported = await trx.rawQuery(
      `select to_char(max(finished_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                as "lastImportAt"
       from job_runs
       where job_name = :name and status = 'completed'`,
      { name: MELEE_JOB_NAME }
    )

    const row = (totals.rows as Record<string, unknown>[])[0] ?? {}
    const missingRows = missing.rows as Record<string, unknown>[]

    return {
      tournaments: Number(row.tournaments ?? 0),
      withStandings: Number(row.withStandings ?? 0),
      players: Number(row.players ?? 0),
      entries: Number(row.entries ?? 0),
      entriesWithDeck: Number(row.entriesWithDeck ?? 0),
      entriesPartial: Number(row.entriesPartial ?? 0),
      entriesInvalid: Number(row.entriesInvalid ?? 0),
      entriesUnpublished: Number(row.entriesUnpublished ?? 0),
      firstDate: (row.firstDate as string | null) ?? null,
      lastDate: (row.lastDate as string | null) ?? null,
      missing: missingRows.slice(0, MISSING_LIMIT).map((event) => ({
        id: Number(event.id),
        type: String(event.type),
        location: String(event.location),
        country: String(event.country),
        date: String(event.date),
        players: Number(event.players),
        organizer: (event.organizer as string | null) ?? null,
      })),
      weeks: (weeks.rows as Record<string, unknown>[]).map((week) => ({
        week: String(week.week),
        weekend: weekendOf(String(week.week)),
        tournaments: Number(week.tournaments ?? 0),
        withStandings: Number(week.withStandings ?? 0),
      })),
      missingTruncated: missingRows.length > MISSING_LIMIT,
      lastImportAt:
        ((imported.rows as Record<string, unknown>[])[0]?.lastImportAt as string | null) ?? null,
    }
  }
}

/** Null rather than zero where no marketplace has been imported for the card. */
function priceSummary(
  row: Record<string, unknown>,
  eurRate: number | null
): CardPriceSummary | null {
  const source = row.source as PriceSource | null
  if (!source) return null

  const asNumber = (value: unknown) =>
    value === null || value === undefined ? null : Number(value)
  const price = headlinePrice({
    market: asNumber(row.market),
    low: asNumber(row.low),
    mid: asNumber(row.mid),
  })
  if (price === null) return null

  const low = asNumber(row.low)

  return {
    source,
    currency:
      eurRate === null ? String(row.currency ?? PRICE_SOURCE_CURRENCY[source]) : DISPLAY_CURRENCY,
    price: eurRate === null ? price : round2(price * eurRate),
    low: low === null || eurRate === null ? low : round2(low * eurRate),
    fetchedAt: row.fetchedAt === null ? null : String(row.fetchedAt),
  }
}

function cardSummary(
  rows: Record<string, unknown>[],
  archetypes: CardArchetypeUsage[],
  decks: number
): CardMetaSummary {
  const num = (row: Record<string, unknown>, key: string) => Number(row[key] ?? 0)
  const total = (key: string) => rows.reduce((sum, row) => sum + num(row, key), 0)

  const games = total('games')
  const wins = total('wins')
  const copyWeight = rows.reduce(
    (sum, row) => sum + num(row, 'averageCopies') * num(row, 'decks'),
    0
  )
  const winPercentage = games > 0 ? (wins / games) * 100 : 0

  // The baseline is standardised on the card's archetype mix, each archetype's rate shrunk
  // toward the pooled one first: a plain average read a staple as +24 points, because a
  // 0-2 deck without the card voted as loudly as a forty-game one.
  const comparable = rows.filter((row) => num(row, 'gamesWithout') > 0 && num(row, 'games') > 0)
  const withoutPrior = shrinkage(
    rows.map((row) => ({ successes: num(row, 'winsWithout'), trials: num(row, 'gamesWithout') }))
  )
  const weight = comparable.reduce((sum, row) => sum + num(row, 'games'), 0)
  const withoutWinPercentage =
    weight > 0
      ? (comparable.reduce(
          (sum, row) =>
            sum +
            num(row, 'games') *
              shrink(num(row, 'winsWithout'), num(row, 'gamesWithout'), withoutPrior),
          0
        ) /
          weight) *
        100
      : null

  // The pull is read off every archetype's decks, the card's or not, which is the field.
  const cutPull = cutStrength(
    rows.map((row) => ({
      entries: num(row, 'cutEntries'),
      made: num(row, 'cutMade'),
      expected: num(row, 'cutExpected'),
    }))
  )
  const running: CutRecord = {
    entries: total('cutEntriesWith'),
    made: total('cutMadeWith'),
    expected: total('cutExpectedWith'),
  }

  return {
    archetypes: archetypes.length,
    totalArchetypes: rows.length,
    averageCopies: decks > 0 ? round2(copyWeight / decks) : 0,
    playsetPercentage: decks > 0 ? round2((total('playsetDecks') / decks) * 100) : 0,
    games,
    winPercentage: round2(winPercentage),
    withoutWinPercentage: withoutWinPercentage === null ? null : round2(withoutWinPercentage),
    delta: withoutWinPercentage === null ? null : round2(winPercentage - withoutWinPercentage),
    conversionMade: running.made,
    ...conversionFields(running, cutPull),
  }
}
