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
  type MetaCut,
  type MetaDimension,
} from '#constants/meta'

/**
 * How many unimported events the coverage report names before it stops.
 *
 * The point of the list is that a reader can go and look at what is missing,
 * not that it is exhaustive: a scope spanning a whole set can be short by a
 * hundred small events, and printing all of them buries the six that matter in
 * the window somebody is actually reading.
 */
const MISSING_LIMIT = 50

/** What a finished import calls itself in `job_runs`; see BaseJob.execute. */
const MELEE_JOB_NAME = 'ImportMeleeTournaments'

/**
 * How many weeks the coverage breakdown carries.
 *
 * A season's worth: enough to see whether a gap is one weekend or a habit, and
 * short enough that the panel stays a panel.
 */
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
 * One card as it is used in one zone, against the decks that do not use it
 * there.
 *
 * The card-level `without` below cannot answer a sideboard question: a staple
 * that every main deck runs leaves almost nobody in the group that skipped it
 * entirely, so a sideboard copy of it read against that group says "everybody
 * plays this" under a heading about sideboards. Split by zone, the comparison
 * is the one a reader is actually making - the lists with it in the side
 * against the lists without it in the side, main deck copies included on both
 * sides because they are not what is being asked about.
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
  /**
   * The aspects of the printing this name resolved to, empty where it resolved
   * to none - which is a card with no aspect, and also a name that resolved to
   * nothing at all. Both are the same answer to the only question asked of it:
   * naming this card's aspect cannot succeed.
   */
  aspects: string[]
  /** Decks running the card at all, in either zone; drives the default order. */
  decks: number
  copies: CardCopyStats[]
  /** The same comparison as `without`, asked once per zone; see CardZoneStats. */
  zones: CardZoneStats[]
  /**
   * The rest of the archetype: the decks that left the card out entirely.
   *
   * Without it a card's win rate can only be read against the archetype's
   * average, which the card's own decks are part of - so a staple every list
   * runs looks like it does nothing. Null where every deck runs it, because
   * then there is genuinely nothing to compare against.
   */
  without: { decks: number; matches: number; games: number; winPercentage: number } | null
  /**
   * How much more often this archetype runs the card in its main deck than
   * every list built on the same leader aspects does: its inclusion here over
   * its inclusion there. 1 is "as everyone in these colours"; 2 is twice as
   * often. Association, not performance - that is `without`. Null where the
   * leader's aspects are unknown or the card is not in the main deck.
   */
  lift: number | null
}

/**
 * What the archive holds for one scope, and what it is missing.
 *
 * Every figure on this site is computed over the events that were imported, and
 * an event whose organiser never published its standings is invisible in every
 * one of them - it simply is not there. Stating how many of those there are is
 * the difference between a number and a number somebody can weigh.
 */
export type CoverageReport = {
  /** Events on record inside the scope. */
  tournaments: number
  /** ...of which have at least one standing imported. */
  withStandings: number
  /** Players the events themselves declared, standings or not. */
  players: number
  /** Entries actually recorded. */
  entries: number
  /** ...of which registered a main deck. */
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
    /**
     * Who ran it, where the event names an organiser.
     *
     * A name, not a link: the organiser pages carry contact addresses and stay
     * behind a session, and a nav entry that answers with a login form is a nav
     * entry that lied. What a reader is owed here is which shop did not publish,
     * which is a public fact about a public event.
     */
    organizer: string | null
  }[]
  /**
   * The same tally, one row per week of tournaments.
   *
   * The scope's total answers "how much is missing"; this answers "was it one
   * bad weekend or is it every weekend", which is the question that decides
   * whether a trend line can be read at all.
   */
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
  /**
   * The archetype this report is restricted to playing against, or null for
   * every opponent. Echoed back so the reader cannot be looking at one matchup's
   * numbers under another matchup's heading after a slow response.
   */
  opponent: { leader: string; base: string } | null
  /** The archetype's own numbers, so a card's split has something to beat. */
  baseline: { decks: number; matches: number; games: number; winPercentage: number }
  cards: DeckCardStats[]
}

/** The games under the matches, which are a second reading of the same rows. */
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
}

export type MatchupCell = GameRecord & {
  player: number
  opponent: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Match win rate, the measure a matchup is normally quoted in. */
  winPercentage: number
}

/** One player's record on one archetype, inside the scope. */
export type ArchetypePilot = {
  playerId: number
  name: string
  entries: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Top 8 finishes and titles, at events big enough to have a cut; see CUT_FIELD. */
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
  archetypes: MatchupArchetype[]
  cells: MatchupCell[]
}

export type CardArchetypeUsage = {
  leader: string
  base: string
  aspect: string
  /** Decks of this archetype running the card. */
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
  /** Entries at events big enough to have a cut, and the ones that made it. */
  conversionEntries: number
  conversionMade: number
  rawConversionPercentage: number | null
  conversionPercentage: number | null
  /** The field's rate over those same events, the baseline the above is read against. */
  fieldConversionPercentage: number | null
}

/** Inclusion over time, so a card that is on the way out reads as one. */
export type CardTrend = {
  buckets: string[]
  /** Null where the scope had no decks that period, which is a gap and not a zero. */
  inclusion: (number | null)[]
}

/**
 * What a copy has cost, day by day.
 *
 * Starts the first time the price import ran, not the card's release: nothing
 * was recorded before there was a table to record it in, and inventing the
 * earlier part of the line would be inventing prices.
 */
export type CardPriceTrend = {
  days: string[]
  prices: (number | null)[]
}

/** What a copy costs, where a marketplace has been imported for it. */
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

/** One card on the dashboard's shortlists: how much of the field runs it, and whether it helps. */
export type CardHighlight = {
  cardId: number
  name: string
  /** Decklists running it in the main deck, and the share of the field that is. */
  decks: number
  inclusion: number
  /** Game win rate of those decks, shrunk toward the field; see getCardHighlights. */
  winPercentage: number
  /** The same measure over every other deck in scope. Null where there is no other deck. */
  withoutWinPercentage: number | null
  delta: number | null
}

/** What a copy has done on the market lately, for the cards people actually play. */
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

/** One archetype as an event brought it, against how the field brings it. */
export type TournamentDeck = {
  leader: string
  base: string
  aspect: string
  /** Decklists of this archetype at the event, and the share of the room that is. */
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
  /** Best finish the archetype reached here, null where nobody was placed. */
  best: number | null
}

export type TournamentDecksReport = {
  entries: number
  fieldEntries: number
  field: { set: string | null; format: string | null }
  decks: TournamentDeck[]
}

/** One card as an event ran it, against how the wider field runs the same card. */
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
  /** What the comparison is against, in words the page can print. */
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
 * Never a number: how many games a period needs before its win rate is a
 * reading rather than noise depends on how much data the scope holds. sqrt of
 * the average populated period, because that is the rate at which the error on
 * a rate shrinks - the same rule the matchup matrix greys cells by.
 */
/**
 * What a deck's meta win rate can be said to be, and nothing more.
 *
 * One axis and a written rule, which is the only shape a tier passes the 1.24.0
 * test in: `above` when the whole interval clears 50%, `below` when the whole
 * of it falls short, `level` when 50% is inside it, `thin` when the deck has
 * fewer matches than the scope's reading bar. Not "better than the others" - a
 * relative tier always fills its tiers - but "better than chance", which with
 * tournament samples will leave most decks level, and that is the finding.
 */
export function bandOf(interval: [number, number], matches: number, bar: number): Band {
  if (matches < bar) return 'thin'
  if (interval[0] > 50) return 'above'
  if (interval[1] < 50) return 'below'
  return 'level'
}

/** z for a two-sided 95% interval. */
const Z95 = 1.96

/**
 * The 95% interval of a shrunk rate, as percentages. The prior enters as the
 * pseudo-successes and pseudo-failures it already adds to the estimate, so the
 * interval and the point are read off one distribution - a thin deck gets the
 * prior's width, not the width of its three matches.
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
  /** Null where the archetype was absent that period - a gap, not a zero. */
  metaPercentage: number | null
  /**
   * Shrunk toward the field, the same way the meta table's rate is, so a period
   * the deck played four matches in still has a readable number instead of a
   * hole. Null only on absence.
   */
  winPercentage: number | null
  /** The same period before shrinking, so the actual record stays visible. */
  rawWinPercentage: number | null
  /**
   * How many of that period's entries made the cut, shrunk like the win rate.
   *
   * Only over the events big enough to have a cut, which is the same rule the
   * standings use - a store showdown of twelve has no top 8 to miss, and
   * counting it as a failure to convert would punish a deck for where it was
   * taken. Null where the archetype was at no such event that period.
   */
  conversionPercentage: number | null
  /** The entries that could have made a cut, so the rate has its denominator. */
  conversionEntries: number
}

export type DeckTrend = {
  leader: string
  base: string
  aspect: string
  /** One point per entry in the report's `buckets`, in the same order. */
  points: TrendPoint[]
}

export type TrendReport = {
  bucket: TrendBucket
  buckets: string[]
  decks: DeckTrend[]
}

export type DeckScore = {
  /** Empty on an axis that does not name a leader; see DIMENSION_SQL. */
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
  /** The record behind the rate, for a reader who wants it spelled out. */
  matchWins: number
  matchLosses: number
  matchDraws: number
  rawWinPercentage: number
  winPercentage: number
  /** Games rather than matches, for a reader who wants the 2-1s. Always raw. */
  gameWinPercentage: number
  metaPercentage: number
  /**
   * Share times shrunk win rate, over that product summed across the scope: the
   * part of the field a reader has to prepare for, counting a deck both by how
   * often it shows up and by how often it wins when it does. Sums to a hundred
   * like the share, is read against it, and is what the ranking is ordered by.
   *
   * It answers "what will I face", which is mostly presence: win rates sit
   * close to 50%, so the product moves a share by little. "What wins" is the
   * meta win rate below, a sort of its own. A single score folding the two
   * together (share times the edge over 50) was tried and dropped: a widely
   * played deck at 49% sank to the bottom and a rare winner never surfaced,
   * and nobody could say what question the order answered.
   */
  metaRelevance: number
  /**
   * Win rate against the field as it is weighted by relevance, rather than as
   * the deck happened to meet it - a deck that farmed the bottom tables reads
   * lower here than in its own record, and one that beats the decks that
   * matter reads higher.
   *
   * How far each matchup strays from the deck's own record is shrunk, and an
   * opponent it never met counts at its win rate: where there is no evidence
   * that a deck does better or worse against someone, it is read as doing what
   * it usually does. See weighMatchups.
   */
  metaWinPercentage: number
  /**
   * The same weighting over the matchups as recorded, without shrinking, and
   * over the opponents actually met. Null where it met nobody in the field.
   */
  rawMetaWinPercentage: number | null
  /**
   * Where the shrunk win rate lies with 95% probability, from the same Beta the
   * shrinking draws on: what was observed plus the prior's pseudo-matches. A
   * pair of percentages, lowest first.
   */
  winInterval: [number, number]
  /**
   * The same width around the meta win rate. The weighted matchups move the
   * rate, not the evidence under it - which is the deck's own matches - so the
   * interval is the deck's, carried to where its matchups put it.
   */
  metaWinInterval: [number, number]
  /** The label the meta win rate reads as; see bandOf. */
  band: Band
  /**
   * Entries that finished in the cut, over entries at events big enough to
   * have one, shrunk toward the field's own conversion rate. Null where the
   * archetype was only ever brought to small events, which is a different
   * statement from "never converted".
   */
  conversionPercentage: number | null
  /** The same rate before shrinking, so the raw record stays visible. */
  rawConversionPercentage: number | null
  /** The denominator above, so a reader can see how much it rests on. */
  conversionEntries: number
}

/** One group of the field, at the three levels the field is read at. */
export type SplitGroup = {
  /** Matches a key in CUT_GROUPS; the client names it. */
  key: string
  entries: number
  /** Share of every deck in scope. */
  share: number
  /** Entries at events big enough to have a cut, and how many made it. */
  cutEntries: number
  cutMade: number
  /** Share of the decks that made a cut, rather than of the decks brought. */
  cutShare: number
  winners: number
  winnerShare: number
  matches: number
  /** Raw: the groups are each other's opponents, so there is no field to shrink
   *  toward that is not one of them. */
  winPercentage: number
}

export type SplitReport = {
  cut: MetaCut
  groups: SplitGroup[]
  /** The denominators, so a client can say what a share is a share of. */
  entries: number
  cutEntries: number
  winners: number
}

/** One side of a comparison, or null where that scope never saw the deck. */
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

/** Map key for one archetype. The separator cannot occur in a card name, so
 *  two different pairs can never collapse onto the same key. */
export const archetypeKey = (leader: string, base: string) => `${leader}||${base}`

/** What a row is called when the axis left both halves empty. */
const UNKNOWN_LABEL = 'Unknown'

/** The three game counts a row carries, and the rate they make. */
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
 * The cut a conversion rate is measured against, and the field size below which
 * measuring one is meaningless.
 *
 * A twelve-player store showdown has a top 8 that half the room makes, so
 * counting it would say more about which events a deck was taken to than about
 * the deck. Sixteen is the smallest field where a top 8 is a cut rather than
 * attendance.
 */
const CONVERSION_CUT = 8
export const CONVERSION_MIN_PLAYERS = 16

/**
 * The events a conversion is measured on, as a condition over `t`. An event
 * still being played is left out of the count altogether: its table is the
 * round in progress, and a deck in eighth after round three has made no cut.
 */
const CUT_FIELD = `t.players >= ${CONVERSION_MIN_PLAYERS} and t.finished`

/** How many pilots an archetype page lists. */
const PILOT_LIMIT = 10

/** How many cards each of the tournament's two shortlists holds. */
const TOURNAMENT_CARD_LIMIT = 12

/** A card has to be in this share of the room before it can be a signature. */
const STAND_OUT_FLOOR = 0.05

/** How many cards each dashboard shortlist holds, unless the caller asks otherwise. */
const HIGHLIGHT_LIMIT = 5

/**
 * How far back a price move is measured, and the price below which one is not
 * worth reporting.
 *
 * A fortnight covers the weekend a set or a result actually moves a card, and
 * is short enough that the move is still news. The floor is in the currency the
 * shop quotes, before conversion, because that is where the rounding happens:
 * bulk sits at a few cents, and a cent of rounding on it is a double-digit
 * percentage.
 */
const PRICE_WINDOW_DAYS = 14
const PRICE_FLOOR = 0.5

/**
 * How far a price may move in a fortnight and still be a price move.
 *
 * Four times, or a quarter. Past that it is not the market, it is the import:
 * the shop hangs several products off one card, and a run that matches the
 * serialized printing for a day reports a common at forty euro and back again.
 * Left in, those rows are the whole of the list - they are the largest moves on
 * record by construction - and the reader is told that a bulk uncommon
 * quintupled. A genuine spike after a result or a spoiler is inside this band.
 */
const PRICE_MAX_RATIO = 4

/**
 * A draw is half a win, everywhere a rate is taken.
 *
 * Counting it as a loss - which dividing by the total silently does - makes a
 * deck that draws often look beaten by decks it never lost to, and SWU's
 * timed rounds produce enough draws for that to move a table.
 */
const rate = (wins: number, draws: number, total: number) =>
  total > 0 ? (wins + draws / 2) / total : 0

export type Sample = {
  successes: number
  trials: number
  /**
   * The rate this sample is measured against, where the samples do not share
   * one. A matchup is read against its own deck's win rate: decks differ in
   * strength, and measured against one common mean that difference would be
   * counted as matchups differing, which shrinks every matchup too little.
   */
  expected?: number
}

/**
 * How hard to pull a small sample toward the field, measured from the field.
 *
 * The question "is a 30% win rate over ten matches real, or is it ten unlucky
 * matches" has no answer in that deck's own row; it has one in the spread of
 * every other deck. Beta-binomial method of moments: the variance actually
 * observed between decks is what the decks genuinely differ by plus what
 * sampling alone would produce, so subtracting the second leaves the first,
 * and the prior weighs as many trials as it takes to see through that spread.
 *
 * A tight field therefore shrinks hard - the differences on show are mostly
 * noise - and a field where decks really do separate barely shrinks at all.
 * Neither is a constant anyone had to pick, which is the point: with a top-8
 * filter on, the scope shrinks and the threshold moves with it.
 *
 * The spread is read only off the archetypes whose own rate is readable, and
 * the prior can never outweigh the best-evidenced row. Both guards exist for
 * the same failure, which the conversion column showed first: a format has
 * hundreds of archetypes somebody brought once, their rates are pure noise,
 * and subtracting that noise leaves nothing - so the estimator concluded that
 * every difference was luck and flattened a deck with 400 entries onto the
 * field average alongside the deck with one.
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
  // The prior is allowed to be as strong as the row it would be shrinking, and
  // no stronger: past that it stops being a correction and becomes the answer.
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

/** One archetype against one opponent archetype, both keyed by archetypeKey. */
export type PairRecord = {
  player: string
  opponent: string
  matches: number
  wins: number
  draws: number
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

/**
 * What a deck is expected to score against one opponent: its own shrunk rate,
 * moved by how far this matchup strays from the deck's record - the departure
 * shrunk toward none, as far as the matches behind it allow.
 *
 * The departure is added to the shrunk rate rather than the matchup shrunk
 * toward it: the shrunk rate already spent the deck's matches once, and
 * pulling each raw cell toward it would spend them again - a deck that went 70%
 * against everybody would come out above its own win rate for no other reason
 * than having been met by the decks that weigh most.
 */
export function matchupExpectation(model: MatchupModel, pair: PairRecord, own: number): number {
  if (pair.matches === 0) return own
  const departure =
    (pair.matches / (pair.matches + model.strength)) *
    (pair.successes / pair.matches - model.recordRate(pair.player))
  return clamp(own + departure, 0, 1)
}

/**
 * Each deck's rate against a field, as the field is weighted rather than as
 * the deck happened to meet it.
 *
 * `weights` sum to a hundred over the field, and every opponent not met counts
 * at the deck's own rate - so the weighted mean is that rate moved by the
 * matchups that were met, each as far as its evidence takes it. A deck whose
 * matchups all match its record is left exactly at its win rate. `faced` is the
 * share of the field's weight the deck has actually played against.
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

/*
 * The archetype is stored nowhere. It is derived from the base card an entry
 * resolved to, falling back to the raw scraped name when the catalog has no
 * printing under that name. Both expressions come from #constants/star_wars so
 * the queries below cannot drift apart from each other or from the TypeScript
 * version of the same rule.
 */
const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
const OPP_ASPECT = aspectSql('obc', 'oe.base_name')

/**
 * What each axis groups by, as the three columns every reading of the ranking
 * needs: the leader it names, the base it names, and the aspect it is coloured
 * by.
 *
 * Built per side rather than written twice, because the matchup matrix groups
 * both halves of a match the same way: the player's side reads from `lc`/`bc`
 * and the opponent's from `olc`/`obc`, and a matrix whose two axes disagreed
 * about what a row is would not mirror.
 *
 * An axis that does not name one of the two leaves it empty rather than null:
 * the column is what the table prints and what the row is keyed by, and a null
 * would have to be handled at every one of those. Empty says "this axis does
 * not answer for that", which is exactly what it means.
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

  /* An aspect we could not read and a base we could not resolve are the same
     answer - we do not know - so they are one row rather than two both called
     Unknown. */
  const unknownAspect = `case when coalesce(${aspect}, '') in ('', 'Unknown') then 'Unknown' else ${aspect} end`

  /*
   * Sorted, or one pair is two rows.
   *
   * The publisher stores a leader's aspects in the order they are printed, and
   * that order is not the same for every card: Aggression/Heroism and
   * Heroism/Aggression are the same two colours and were coming back as two
   * separate archetypes, each with half the decks.
   */
  const leaderAspects = `coalesce(
    nullif(
      array_to_string(array(select jsonb_array_elements_text(${leaderCard}.aspects) order by 1), ' '),
      ''
    ),
    'Unknown'
  )`

  /*
   * The coloured half of the pair.
   *
   * A leader carries one of the four aspects and one alignment - Heroism or
   * Villainy - and only the four have a colour of their own; taking whichever
   * came first alphabetically painted half the rows neutral grey. The colour has
   * to be part of the grouping, or one pair becomes two rows, so it is picked
   * here rather than on the client.
   */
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
      // A leader's own aspects, not its base's: grouped by leader, the base is
      // whatever each of its players chose and colouring by it would be
      // arbitrary.
      return { leader, base: `''`, aspect: `coalesce(${leaderCard}.aspects->>0, '')` }
    case 'base':
      return { leader: `''`, base, aspect }
    case 'aspect':
      return { leader: `''`, base: unknownAspect, aspect: unknownAspect }
    case 'leaderAspects':
      /* The pair of aspects a leader is built on - Vigilance/Heroism, and so on
         - which is the reading a beginner can hold in their head: two colours,
         and what everybody is doing with them. */
      return { leader: `''`, base: leaderAspects, aspect: leaderAspectColour }
    case 'set':
      // The set the leader came from, which is the coarsest reading there is:
      // whether a format is still being played with last season's decks.
      return { leader: `''`, base: `coalesce(${leaderCard}.set, '')`, aspect: `''` }
    default:
      return { leader, base, aspect }
  }
}

/**
 * A match with the player's side resolved to an archetype.
 *
 * tournaments is joined even when nothing is being filtered on it: every one of
 * these reports answers to the same tournament filters as the list pages, and a
 * join on a primary key the row already carries costs nothing.
 */
const FROM_PLAYER = `
  from matches m
  join entries e on e.id = m.entry_id
  join tournaments t on t.id = e.tournament_id
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

/** ...and with the opponent's side resolved too. Excludes byes either way. */
const FROM_BOTH = `${FROM_PLAYER}
  join entries oe on oe.id = m.opponent_entry_id
  left join cards olc on olc.id = oe.leader_card_id
  left join cards obc on obc.id = oe.base_card_id`

/** An entry whose leader and base both failed to resolve says nothing. */
const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`

/**
 * The lists whose cards can be counted.
 *
 * A list read short - fewer cards than melee declares it holds - is still a
 * real deck and keeps its archetype, its matches and its place in the meta
 * share. What it cannot do is answer "how many decks of this archetype ran this
 * card": every card it is missing counts as a deliberate omission, and every
 * inclusion percentage of that archetype comes out lower than the truth.
 *
 * A list melee marks Not Valid is the same case at its extreme: it keeps its
 * archetype, and its cards are dropped on import, so counted here it was a
 * list that ran nothing - every card of its archetype read as left out by one
 * more deck. HMW opened with one list in eight in that state.
 *
 * So: a complete list, or an `absent` one that still holds cards - the archive
 * has a few dozen, whole lists whose state says otherwise (see the empty-page
 * note in reread_decklists). The lookup is spent on those alone: a complete
 * list always has cards, since an empty page is never called complete, and
 * asking all of them tripled the cost of every card query over the archive.
 *
 * Applied where cards are counted, and nowhere else. See DECK_STATES.
 */
const COUNTABLE_DECK = `(e.deck_state = 'complete' or (e.deck_state = 'absent'
  and exists (select 1 from deck_cards counted where counted.entry_id = e.id)))`
const OPP_KNOWN = `not (${OPP_LEADER} = 'Unknown' and ${OPP_BASE} = 'Unknown')`

export default class MetaManager {
  /**
   * Meta share is counted in entries rather than matches: an entry is one
   * player bringing one deck to one tournament, which is the unit "how much of
   * the field was this deck" actually means. Win rate is counted over every
   * match row, both perspectives included, because that is the per-deck view.
   *
   * Quoted per match, like the matchup matrix, rather than per game: a swiss
   * standing is made of matches won, and a deck that takes its wins 2-0 and
   * loses 1-2 is not better than its record. Games are still returned, for a
   * reader who wants to know how close those matches were.
   *
   * Byes are excluded from every rate. They are a property of the bracket, not
   * of the deck, and a deck that drew two of them would otherwise carry two
   * free wins into its win rate.
   */
  async getDeckScores(
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<DeckScore[]> {
    const { scores } = await this.scoreDecks(filters, dimension)
    return scores
  }

  /**
   * The ranking, with what it was computed from: the matchups and each deck's
   * shrunk rate, which a page weighing the same matchups against a field of its
   * own needs too - and would otherwise have to query a second time.
   */
  async scoreDecks(
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<{ scores: DeckScore[]; model: MatchupModel; ownRate: Map<string, number> }> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const group = dimensionSql(dimension, 'player')

    /*
     * Everything below this line is the same statement at every grain: the
     * relevance, the shrinking and the share are computed over whatever the rows
     * come back as, so an axis is a `group by` and nothing else. That is what
     * keeps the shares adding up to a hundred on all five.
     */
    const result = await trx.rawQuery(
      `select ${group.leader} as leader,
              ${group.base} as base,
              ${group.aspect} as aspect,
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
                as "gameDraws",
              count(distinct e.id) filter (where ${CUT_FIELD})::int as "conversionEntries",
              count(distinct e.id) filter (
                where ${CUT_FIELD} and e.rank is not null and e.rank <= ${CONVERSION_CUT}
              )::int as "conversionMade"
       ${FROM_PLAYER}
       where ${KNOWN}${scope.sql}
       group by 1, 2, 3`,
      scope.bindings
    )

    const stats = (result.rows as Record<string, unknown>[]).map((row) => {
      const gameWins = Number(row.gameWins ?? 0)
      const gameDraws = Number(row.gameDraws ?? 0)
      return {
        leader: String(row.leader),
        base: String(row.base),
        aspect: String(row.aspect ?? ''),
        playCount: Number(row.playCount ?? 0),
        matches: Number(row.matches ?? 0),
        matchWins: Number(row.matchWins ?? 0),
        matchDraws: Number(row.matchDraws ?? 0),
        gameWins,
        gameDraws,
        games: gameWins + Number(row.gameLosses ?? 0) + gameDraws,
        conversionEntries: Number(row.conversionEntries ?? 0),
        conversionMade: Number(row.conversionMade ?? 0),
      }
    })

    const totalOccurrences = stats.reduce((sum, s) => sum + s.playCount, 0) || 1

    /*
     * Two separate priors. The win-rate field mean lands on 50% by
     * construction - every match is stored from both sides, so one deck's win
     * is another's loss - which is what makes shrinking toward 50 defensible
     * rather than assumed. Conversion has no such symmetry: its field mean is
     * roughly the cut over the average field size, nowhere near 50, and
     * shrinking toward 50 would have promoted every deck nobody cut with.
     */
    const winPrior = shrinkage(
      stats.map((s) => ({ successes: s.matchWins + s.matchDraws / 2, trials: s.matches }))
    )
    const conversionPrior = shrinkage(
      stats.map((s) => ({ successes: s.conversionMade, trials: s.conversionEntries }))
    )

    const rated = stats.map((s) => ({
      ...s,
      key: archetypeKey(s.leader, s.base),
      metaPct: (s.playCount / totalOccurrences) * 100,
      smoothedWin: shrink(s.matchWins + s.matchDraws / 2, s.matches, winPrior) * 100,
      winInterval: shrunkInterval(s.matchWins + s.matchDraws / 2, s.matches, winPrior),
    }))

    // The same bar the pages grey a number under, so a thin band and a grey
    // figure are one rule.
    const readingBar = minGamesToRead(stats.map((s) => s.matches).filter((n) => n > 0))

    /* The smoothed rate, not the raw one: a deck brought once that went 3-0
       would otherwise weigh as much as one brought twice that broke even, which
       is the noise the shrinking exists to keep out of the order. */
    const relevanceTotal = rated.reduce((sum, s) => sum + s.metaPct * s.smoothedWin, 0)
    const relevance = new Map(
      rated.map((s) => [
        s.key,
        relevanceTotal > 0 ? ((s.metaPct * s.smoothedWin) / relevanceTotal) * 100 : 0,
      ])
    )

    const ownRate = new Map(rated.map((s) => [s.key, s.smoothedWin / 100]))
    const model = await this.matchupModel(scope, dimension)
    const metaWin = weighMatchups(model, ownRate, relevance)

    const relevanceOf = (key: string) => relevance.get(key) ?? 0
    const metaWinOf = (s: (typeof rated)[number]) =>
      (metaWin.get(s.key)?.shrunk ?? s.smoothedWin / 100) * 100

    /* On the unrounded figure, then on something stable: the long tail of decks
       brought once all rounds to 0.00, and ordered by that it would come out in
       whatever order the `group by` produced, differently on every load. */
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
        /* What the row is called, decided here rather than by each page: an
           axis that names only one of the two would otherwise be printed as
           "Vigilance " with a stray separator on every client that forgets. */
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
        metaRelevance: round2(relevanceOf(s.key)),
        metaWinPercentage: round2(metaWinOf(s)),
        winInterval: s.winInterval,
        metaWinInterval: shift(s.winInterval, metaWinOf(s) - s.smoothedWin),
        band: bandOf(shift(s.winInterval, metaWinOf(s) - s.smoothedWin), s.matches, readingBar),
        rawMetaWinPercentage: against && against.raw !== null ? round2(against.raw * 100) : null,
        conversionEntries: s.conversionEntries,
        rawConversionPercentage:
          s.conversionEntries > 0 ? round2((s.conversionMade / s.conversionEntries) * 100) : null,
        conversionPercentage:
          s.conversionEntries > 0
            ? round2(shrink(s.conversionMade, s.conversionEntries, conversionPrior) * 100)
            : null,
      }
    })

    return { scores, model, ownRate }
  }

  /**
   * Every archetype against every other, over the rows the ranking counts, and
   * how far a matchup has to be trusted before it moves a deck off its record.
   *
   * Over the same rows the ranking counts - the player's side in scope, byes
   * and unreadable opponents left out - so a cut weighs its decks against the
   * field the cut is made of, and an opponent outside it carries no weight.
   *
   * What gets shrunk is a matchup's departure from its deck's own record,
   * toward no departure at all, with a strength read off how far matchups
   * really stray from their deck's record. Most cells of a matrix rest on two or
   * three matches, and weighted unshrunk a deck that went 2-0 against the most
   * played archetype would carry that 100% at the largest weight in the sum.
   */
  private async matchupModel(scope: SqlScope, dimension: MetaDimension): Promise<MatchupModel> {
    const trx = transactionService.getTransaction()
    const mine = dimensionSql(dimension, 'player')
    const theirs = dimensionSql(dimension, 'opponent')

    const result = await trx.rawQuery(
      `select ${mine.leader} as leader,
              ${mine.base} as base,
              ${theirs.leader} as opp_leader,
              ${theirs.base} as opp_base,
              count(*)::int as matches,
              count(*) filter (where m.winner = 'player')::int as wins,
              count(*) filter (where m.winner = 'draw')::int as draws
       ${FROM_BOTH}
       where ${KNOWN} and ${OPP_KNOWN}${scope.sql}
       group by 1, 2, 3, 4`,
      scope.bindings
    )

    const pairs: PairRecord[] = (result.rows as Record<string, unknown>[]).map((row) => {
      const wins = Number(row.wins ?? 0)
      const draws = Number(row.draws ?? 0)
      return {
        player: archetypeKey(String(row.leader), String(row.base)),
        opponent: archetypeKey(String(row.opp_leader), String(row.opp_base)),
        matches: Number(row.matches ?? 0),
        wins,
        draws,
        successes: wins + draws / 2,
      }
    })

    // Each deck's record over these same pairs, which is what its matchups
    // scatter around - not the shrunk rate, which is already pulled inward.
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
   * The same ranking twice, side by side.
   *
   * "How it was before the ban and how it is after", "Europe against North
   * America": two scopes, one row per archetype, and the gap between them. It is
   * two readings of the same statement rather than a statement of its own, which
   * is why it runs getDeckScores twice instead of growing a query - each side
   * has to be shrunk against its own field, or a quiet weekend would make every
   * deck in it look worse than the same deck in a busy one.
   *
   * A deck missing from a side is a zero share and a null rate, and the two are
   * different things: nobody brought it, so it has no record - but its absence
   * is exactly the movement the page exists to show.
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
      /* Only where both sides have a rate: a deck nobody brought on one side has
         no rate there, and treating that as zero would read as "it lost every
         match" rather than "it was not played". */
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
   * What the field is made of, read at the three levels it is read at.
   *
   * What everybody brought, what made a cut, and what won: a group can be half
   * the room and a third of the winners, and that gap is the whole point of
   * asking. The three are shares of different denominators on purpose - among
   * entries, among the entries that made a cut, among winners - so they are not
   * three readings of one number.
   *
   * The win rate is raw here and nowhere else. Shrinking pulls a group toward
   * the field's mean, and these groups between them *are* the field: they would
   * be shrunk toward each other, which is a way of deleting the difference being
   * asked about.
   */
  async getSplit(filters: ListFilter[] = [], cut: MetaCut = 'base'): Promise<SplitReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    /*
     * The variants are read off the same table the archetype names them from,
     * so a set that prints a new kind of common base is one entry in
     * COMMON_BASE_SUFFIX away from being counted correctly here too.
     */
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
                max(e."rank") as rank,
                max(t.players) as players,
                bool_and(t.finished) as finished,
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
              count(*) filter (
                where players >= ${CONVERSION_MIN_PLAYERS} and finished
              )::int as "cutEntries",
              count(*) filter (
                where players >= ${CONVERSION_MIN_PLAYERS} and finished
                  and rank is not null and rank <= ${CONVERSION_CUT}
              )::int as "cutMade",
              count(*) filter (where rank = 1 and finished)::int as winners,
              coalesce(sum(matches), 0)::int as matches,
              coalesce(sum(wins), 0)::int as wins,
              coalesce(sum(draws), 0)::int as draws
       from decks
       group by grp`,
      scope.bindings
    )

    const rows = result.rows as Record<string, unknown>[]
    const sum = (key: string) => rows.reduce((total, row) => total + Number(row[key] ?? 0), 0)
    const entries = sum('entries')
    const cutMade = sum('cutMade')
    const winners = sum('winners')
    const share = (part: number, whole: number) => (whole > 0 ? round2((part / whole) * 100) : 0)

    /* In the declared order, and only the groups that exist: a set that printed
       no splash base has no splash row, which is the truth about that set. */
    const groups: SplitGroup[] = CUT_GROUPS[cut].flatMap((key) => {
      const row = rows.find((candidate) => candidate.grp === key)
      if (!row) return []

      const count = Number(row.entries ?? 0)
      const matches = Number(row.matches ?? 0)
      const made = Number(row.cutMade ?? 0)
      const won = Number(row.winners ?? 0)

      return [
        {
          key,
          entries: count,
          share: share(count, entries),
          cutEntries: Number(row.cutEntries ?? 0),
          cutMade: made,
          cutShare: share(made, cutMade),
          winners: won,
          winnerShare: share(won, winners),
          matches,
          winPercentage: round2(rate(Number(row.wins ?? 0), Number(row.draws ?? 0), matches) * 100),
        },
      ]
    })

    return { cut, groups, entries, cutEntries: cutMade, winners }
  }

  /**
   * The same archetypes, cut into periods, so a deck's direction is visible.
   *
   * The meta table answers "what is good"; it cannot answer "what is rising",
   * because a deck that doubled its share last week and one that halved it show
   * up as the same average.
   *
   * Which decks appear, and in what order, comes from getDeckScores over the
   * whole range rather than from any single period - a deck that spiked once
   * would otherwise displace one that has been strong throughout, and the order
   * would stop matching the meta table the reader just came from.
   *
   * Meta share is per period: the denominator is that period's entries, not the
   * range's, so a share is comparable across a set's life even as attendance
   * grows.
   *
   * Win rate is shrunk, like the meta table's. A period is a fraction of the
   * data a whole range holds, so most of them fall under any honest bar for
   * reading a raw rate - and blanking those left the charts mostly empty and
   * the headline figure stuck weeks behind the deck. The population to shrink
   * toward is every archetype-period in the report, whose pooled rate is 50% by
   * construction; the raw figure travels alongside so nothing is hidden.
   */
  async getDeckTrend(
    filters: ListFilter[] = [],
    bucket: TrendBucket = 'week',
    limit: number | null = null
  ): Promise<TrendReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))

    // Whitelisted rather than bound: date_trunc's field is a keyword, not a
    // value, so it cannot be a parameter.
    //
    // A week here is the same week the report and the archive mean - Postgres
    // truncates to Monday and `#constants/weeks` is built on that, which is why
    // WEEK_STARTS_ON is that day and not a matter of taste. Two pages naming one
    // weekend have to draw its edges in the same place.
    const unit = TREND_BUCKETS.includes(bucket) ? bucket : 'week'

    /*
     * The period in progress is left out entirely. It holds whatever has been
     * imported so far - often a single midweek store event - so beside a
     * finished week every archetype's share and win rate reads as a collapse,
     * and the last point of every plot is the one nobody can trust.
     */
    const result = await trx.rawQuery(
      `select to_char(date_trunc('${unit}', t."date"), 'YYYY-MM-DD') as bucket,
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
              )::int as draws,
              count(distinct e.id) filter (where ${CUT_FIELD})::int as "cutEntries",
              count(distinct e.id) filter (
                where ${CUT_FIELD} and e.rank is not null and e.rank <= ${CONVERSION_CUT}
              )::int as "cutMade"
       ${FROM_PLAYER}
       where ${KNOWN} and t."date" is not null
         and t."date" < date_trunc('${unit}', current_date)${scope.sql}
       group by 1, 2, 3, 4`,
      scope.bindings
    )

    type Row = {
      bucket: string
      decks: number
      wins: number
      draws: number
      matches: number
      cutEntries: number
      cutMade: number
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
        cutEntries: Number(raw.cutEntries ?? 0),
        cutMade: Number(raw.cutMade ?? 0),
      })
      byArchetype.set(key, periods)
    }

    const ordered = [...buckets].sort()
    // One prior for the whole report, read off every archetype-period at once:
    // a single period cannot say how far apart decks really are, but the grid
    // of them can, and that is exactly what shrinkage measures.
    const periodPrior = shrinkage(
      [...byArchetype.values()].flatMap((periods) =>
        [...periods.values()]
          .filter((row) => row.matches > 0)
          .map((row) => ({ successes: row.wins + row.draws / 2, trials: row.matches }))
      )
    )
    /*
     * A prior of its own for the conversion, read the same way: the two rates
     * are not equally noisy - an archetype plays dozens of matches a weekend
     * and is entered at a handful of events with a cut - so one prior serving
     * both would over-smooth one and under-smooth the other.
     */
    const conversionPrior = shrinkage(
      [...byArchetype.values()].flatMap((periods) =>
        [...periods.values()]
          .filter((row) => row.cutEntries > 0)
          .map((row) => ({ successes: row.cutMade, trials: row.cutEntries }))
      )
    )
    const scores = await this.getDeckScores(filters)
    const ranked = limit === null ? scores : scores.slice(0, Math.max(1, Math.trunc(limit)))

    const decks: DeckTrend[] = ranked.map((score) => {
      const periods = byArchetype.get(archetypeKey(score.leader, score.base))
      return {
        leader: score.leader,
        base: score.base,
        aspect: score.aspect,
        // Filled across every period, not only the ones the deck showed up in:
        // a chart that skipped the empty weeks would draw a straight line over
        // an absence and call it continuity.
        points: ordered.map((period) => {
          const row = periods?.get(period)
          const total = bucketTotals.get(period) ?? 0
          return {
            bucket: period,
            decks: row?.decks ?? 0,
            matches: row?.matches ?? 0,
            metaPercentage: row && total > 0 ? round2((row.decks / total) * 100) : null,
            winPercentage:
              row && row.matches > 0
                ? round2(shrink(row.wins + row.draws / 2, row.matches, periodPrior) * 100)
                : null,
            rawWinPercentage:
              row && row.matches > 0 ? round2(rate(row.wins, row.draws, row.matches) * 100) : null,
            conversionEntries: row?.cutEntries ?? 0,
            conversionPercentage:
              row && row.cutEntries > 0
                ? round2(shrink(row.cutMade, row.cutEntries, conversionPrior) * 100)
                : null,
          }
        }),
      }
    })

    return { bucket: unit, buckets: ordered, decks }
  }

  /**
   * Archetype versus archetype, as a matrix.
   *
   * Every match is stored twice, once from each side, which is exactly what a
   * matchup table wants: the row is the deck being played, the column the deck
   * being faced, and the two directions are separate rows that should mirror
   * each other. Quoted as match win rate rather than the game win rate the
   * meta table uses - a matchup is won or lost, not won 2-1.
   *
   * Covers every archetype. `limit` keeps only the most played ones and is
   * there for callers that want an excerpt; the default is the whole matrix,
   * however many pairs that turns out to be.
   *
   * Rows and columns follow the meta ranking, not raw match count, so the
   * matrix reads in the same order as the meta table. Pairs the meta table
   * does not score - they only ever show up as an opponent - sort last.
   */
  async getMatchups(
    limit: number | null = null,
    filters: ListFilter[] = [],
    dimension: MetaDimension = DEFAULT_META_DIMENSION
  ): Promise<MatchupReport> {
    const trx = transactionService.getTransaction()
    /*
     * The cut applies to both sides here, unlike everywhere else. A matrix whose
     * rows were cut decks and whose columns were the whole field would stop
     * mirroring - "cut A beat any B" is not the reverse of "cut B beat any A" -
     * and the mirror is how a reader checks a cell.
     */
    const scope = mergeScopes(
      tournamentScope(filters),
      entryScope(filters),
      entryScope(filters, 'oe')
    )

    /*
     * The clause is built rather than bound because a null bind parameter has
     * no inferable type in Postgres and the driver rejects it outright. The
     * value is a validated positive integer and goes through Math.trunc, so
     * nothing but digits can reach the statement.
     */
    const limitClause = limit === null ? '' : `limit ${Math.trunc(limit)}`

    /*
     * Both sides grouped the same way, and both records counted: a match is won
     * by whoever took more games, and the games underneath it are a second
     * reading of the same rows - a 2-0 and a 2-1 are one match each and not the
     * same afternoon. Which of the two a reader wants is their choice.
     */
    const mine = dimensionSql(dimension, 'player')
    const theirs = dimensionSql(dimension, 'opponent')

    const rows = await trx.rawQuery(
      `with played as (
         select ${mine.leader} as leader,
                ${mine.base} as base,
                ${theirs.leader} as opp_leader,
                ${theirs.base} as opp_base,
                m.winner, m.wins as game_wins, m.losses as game_losses, m.draws as game_draws
         ${FROM_BOTH}
         where ${KNOWN} and ${OPP_KNOWN}${scope.sql}
       ),
       ranked as (
         select leader, base, count(*) as matches
         from played
         group by leader, base
         order by matches desc
         ${limitClause}
       )
       select p.leader, p.base, p.opp_leader, p.opp_base,
              count(*)::int as matches,
              count(*) filter (where p.winner = 'player')::int as wins,
              count(*) filter (where p.winner = 'opponent')::int as losses,
              count(*) filter (where p.winner = 'draw')::int as draws,
              coalesce(sum(p.game_wins), 0)::int as "gameWins",
              coalesce(sum(p.game_losses), 0)::int as "gameLosses",
              coalesce(sum(p.game_draws), 0)::int as "gameDraws"
       from played p
       join ranked r1 on r1.leader = p.leader and r1.base = p.base
       join ranked r2 on r2.leader = p.opp_leader and r2.base = p.opp_base
       group by p.leader, p.base, p.opp_leader, p.opp_base`,
      scope.bindings
    )

    const totals = await trx.rawQuery(
      `select ${mine.leader} as leader,
              ${mine.base} as base,
              ${mine.aspect} as aspect,
              count(*)::int as matches,
              count(*) filter (where m.winner = 'player')::int as wins,
              count(*) filter (where m.winner = 'opponent')::int as losses,
              count(*) filter (where m.winner = 'draw')::int as draws,
              coalesce(sum(m.wins), 0)::int as "gameWins",
              coalesce(sum(m.losses), 0)::int as "gameLosses",
              coalesce(sum(m.draws), 0)::int as "gameDraws"
       ${FROM_BOTH}
       where ${KNOWN} and ${OPP_KNOWN}${scope.sql}
       group by 1, 2, 3
       order by matches desc
       ${limitClause}`,
      scope.bindings
    )

    const archetypes: MatchupArchetype[] = (totals.rows as Record<string, unknown>[]).map((row) => {
      const matches = Number(row.matches)
      const draws = Number(row.draws)
      return {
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

    // Meta order, so the first row of the matrix is the deck at the top of
    // /meta and the two pages read the same way. Archetypes the meta table
    // does not score - they only ever appear as an opponent - sort last.
    const scores = await this.getDeckScores(filters, dimension)
    const rankOf = new Map(scores.map((score, i) => [archetypeKey(score.leader, score.base), i]))
    const rank = (a: MatchupArchetype) =>
      rankOf.get(archetypeKey(a.leader, a.base)) ?? Number.MAX_SAFE_INTEGER
    archetypes.sort((a, b) => rank(a) - rank(b) || b.matches - a.matches)

    const indexOf = new Map(archetypes.map((a, i) => [archetypeKey(a.leader, a.base), i]))

    const cells: MatchupCell[] = []
    for (const row of rows.rows as Record<string, unknown>[]) {
      const player = indexOf.get(archetypeKey(String(row.leader), String(row.base)))
      const opponent = indexOf.get(archetypeKey(String(row.opp_leader), String(row.opp_base)))
      if (player === undefined || opponent === undefined) continue
      const matches = Number(row.matches)
      const draws = Number(row.draws)
      cells.push({
        player,
        opponent,
        matches,
        wins: Number(row.wins),
        losses: Number(row.losses),
        draws,
        winPercentage: round2(rate(Number(row.wins), draws, matches) * 100),
        ...gameRecord(row),
      })
    }

    return { archetypes, cells }
  }

  /**
   * One row of the matrix, for the page about one archetype.
   *
   * The matrix answers "how does the field play against the field", which is
   * 25 by 25 cells the reader has to find their deck inside. Someone on the
   * deck page has already picked a deck; what they are asking is what beats it,
   * and that is a list, not a grid.
   *
   * No cut on the opponent side, unlike the matrix: every archetype this deck
   * actually faced is an answer to the question, including the fringe one that
   * happens to beat it. The caller decides how few matches is too few to show.
   */
  /**
   * Who has played an archetype best, and what the archetype has won.
   *
   * The question a reader brings to a deck page after "is it good" is "whose
   * list do I copy": Limitless and HRI open every deck on its best pilots. Top 8
   * finishes and titles count only at events big enough to have a cut, the rule
   * the Top 8 % is read under - a top 8 at a twelve-player store event is most of
   * the room - and an event still being played counts for neither.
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
                (${CUT_FIELD}) as cut,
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
                count(*) filter (where l.cut and l."rank" <= ${CONVERSION_CUT})::int as top8,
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
         select count(*) filter (where cut and "rank" <= ${CONVERSION_CUT})::int as top8,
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

  async getDeckMatchups(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<MatchupArchetype[]> {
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

    return (result.rows as Record<string, unknown>[]).map((row) => {
      const matches = Number(row.matches)
      const draws = Number(row.draws)
      return {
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
   * The most recent expansion an archetype has readable lists in, under every
   * other filter in force - the format, the country - but whatever the set.
   *
   * For a list pasted from an older meta: compared only with the latest
   * expansion, a deck nobody plays any more has nothing to be held against,
   * when the last expansion it was played in has hundreds of lists.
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
   * The leader and base printings an archetype's lists actually register.
   *
   * An archetype names a base by its aspect - "Command Splash" is any common
   * Command base of the splash sets - and a decklist has to name one card. The
   * commonest wins, among the lists in scope; null where none of them resolved.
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
   * Per-card win rate inside one archetype, split by how many copies a deck
   * ran in the main deck and in the sideboard.
   *
   * Answers "how many copies of this card should I play": a card at 3 copies
   * and a card at 1 copy are different decisions, and lumping them together
   * hides exactly the comparison being asked for.
   *
   * Every split carries its deck and match counts because the small ones are
   * misleading on their own - a card that only one deck ran, in a tournament
   * that deck happened to win, reads as a 100% card.
   *
   * Counted over the lists whose cards were read, baseline included. An entry
   * with no readable list still has an archetype and still counts in the meta
   * share, but here it would join every card's "without" group and pull every
   * inclusion down by one deck, for a list nobody saw. The page divides by the
   * baseline's decks, so the two have to be the same population.
   */
  async getDeckCards(
    leader: string,
    base: string,
    filters: ListFilter[] = [],
    opponent: { leader: string; base: string } | null = null,
    { excludeEntry = null }: { excludeEntry?: number | null } = {}
  ): Promise<DeckCardsReport> {
    const trx = transactionService.getTransaction()

    /*
     * Restricted to one matchup, every number here has to move together: the
     * baseline, the per-card splits and the decks-without group are all built
     * from the same set of matches, or a card's rate against one opponent would
     * be read against the archetype's rate against the whole field - which is
     * the comparison this filter exists to avoid making by hand.
     *
     * The opponent side is scoped too, the same way getDeckMatchups does it, so
     * the matchup row on the page and the baseline underneath it are counting
     * the same matches. They still differ in unit: a matchup is won or lost,
     * while cards are measured over games, and a 2-1 is one match and three
     * games.
     */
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

    // Byes carry free game wins that belong to the bracket rather than to any
    // card, so they are kept out of every rate here, exactly as in the scores.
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

    /*
     * entry_stats collapses each entry to its own record first, so an entry
     * that played nine matches counts once per card rather than nine times
     * when the card slots are joined on.
     */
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

    /*
     * An entry can appear under the same card twice (two in main, one in side),
     * so summing the split deck counts would double it. The distinct total is
     * taken separately.
     */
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

    /*
     * The decks that skipped the card are the archetype minus the ones that
     * ran it, which is a subtraction rather than a query: every entry either
     * has the card or does not, so the two groups partition the baseline.
     */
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

    /*
     * The same subtraction, once per zone: a list either runs the card in this
     * zone or it does not, and the two groups partition the baseline exactly as
     * the card-level pair does. A list running it in both zones belongs to the
     * "with" group of both, which is what makes each zone's answer readable on
     * its own.
     */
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

    /*
     * The aspects of each name, asked once for the whole report.
     *
     * Not part of the queries above because those group by the decklist's text
     * and this is a property of the printing behind it: joining the catalog
     * there would multiply the rows of any name two printings share. A name the
     * catalog never matched simply has none, which is the truthful answer -
     * nothing can be said about the aspect of a card we could not identify.
     */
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
   * Each card's lift: how much more this archetype plays it than the decks
   * built on the same leader aspects do.
   *
   * Inclusion alone cannot say what makes a deck that deck. A card in 90% of the
   * lists can be in 90% of every list in those colours, and then it says nothing
   * about this one; one in 40% that nobody else in the colours runs is its
   * signature. EDHREC moved from a difference of inclusions to this ratio in
   * December 2025: the difference was asymmetric and went wild on cards most
   * decks run. The comparison group is every countable list in scope whose leader
   * has the same aspects, this archetype included.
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
   * The inverse of getDeckCards: one card, and every archetype that runs it.
   *
   * getDeckCards answers "given this deck, which cards earn their slot"; this
   * answers "given this card, who plays it and does it help" - the question a
   * new set actually raises, when nobody knows yet which shells want the card.
   *
   * Matched on `card_id` rather than on the decklist's text, so the printing
   * the import already resolved is the one being counted; a decklist that spells
   * a name the catalog never matched has no card_id and is simply not running
   * it as far as this is concerned.
   *
   * Main deck only. A three-of in the side is a plan against one matchup, not a
   * deckbuilding choice, and averaging the two would report a copy count no
   * decklist contains.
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
      // The constant rather than the word: this said 'Normal' long after the
      // printings were renamed, so the join matched nothing and the page
      // reported no price for every card in the catalog.
      { cardId, variant: DEFAULT_VARIANT }
    )
    const cardRow = (card.rows as Record<string, unknown>[])[0]
    if (!cardRow) throw new Error(`No card with id ${cardId}`)

    /*
     * entry_stats collapses each entry to one row before the card slots are
     * joined on, so an entry that played nine matches is one deck here rather
     * than nine.
     */
    const result = await trx.rawQuery(
      `with entry_stats as (
         select e.id as entry_id,
                ${LEADER} as leader,
                ${BASE} as base,
                ${ASPECT} as aspect,
                max(e.rank) as rank,
                max(t.players) as players,
                bool_and(t.finished) as finished,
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
              count(*) filter (
                where s.players >= ${CONVERSION_MIN_PLAYERS} and s.finished
              )::int as "cutEntries",
              count(*) filter (
                where s.players >= ${CONVERSION_MIN_PLAYERS} and s.finished
                  and s.rank is not null and s.rank <= ${CONVERSION_CUT}
              )::int as "cutMade",
              count(*) filter (
                where r.entry_id is not null and s.players >= ${CONVERSION_MIN_PLAYERS}
                  and s.finished
              )::int as "cutEntriesWith",
              count(*) filter (
                where r.entry_id is not null and s.players >= ${CONVERSION_MIN_PLAYERS}
                  and s.finished and s.rank is not null and s.rank <= ${CONVERSION_CUT}
              )::int as "cutMadeWith"
       from entry_stats s
       left join running r on r.entry_id = s.entry_id
       group by 1, 2, 3`,
      bindings
    )

    const rows = result.rows as Record<string, unknown>[]

    // Every archetype comes back, not only the ones running the card: the ones
    // that never play it are the denominator for how much of the field it
    // reaches, and dropping them in SQL would leave that unanswerable.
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
   * What the room was made of, read against the field it belongs to.
   *
   * A list of archetypes with their counts is the standings again, in fewer
   * words. The question this can answer and the standings cannot is which decks
   * this room had *more* of than the format does, and which ones stayed home -
   * so every archetype carries its share here beside its share over every event
   * of the same set and format, and the gap between the two.
   *
   * The win rate is raw, and stays raw: over the handful of rounds an event
   * lasts there is nothing to shrink toward, and a corrected figure would
   * answer "how good is this deck", which no single Sunday can.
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

    /*
     * Entries lead and matches follow, rather than the usual way round: a deck
     * that was registered and dropped before round one is still part of what
     * the room was made of, and the join the other way would lose it.
     */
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
   * What an event played, and what it played differently.
   *
   * The first half is the obvious one - the cards most of the room ran. The
   * second is the half worth opening the page for: the same cards measured
   * against the field this event belongs to, so a reader sees what this room
   * brought that the rest of the format does not, and what the rest of the
   * format runs that this room left at home.
   *
   * The comparison is against the same set and format across every event,
   * because those are what decide which cards are legal - comparing a Premier
   * event to a pool that includes Limited decks would report the whole card
   * base as an anomaly. The event itself stays in the baseline: taking it out
   * would make a large event stand out against a field it largely is.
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

    /*
     * Decks, not copies, on both sides: "three quarters of the room had one"
     * is the statement being compared, and a card someone ran four of is not
     * four decks. The average copies ride along because two decks running one
     * copy and two running four are the same inclusion and not the same choice.
     */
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
      // Empty strings rather than nulls: a bound null would have to be cast on
      // both sides of the comparison to be read as text at all.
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

    /*
     * A card two people played is a coincidence, not a signature. The floor is
     * read off the event rather than fixed, for the reason confidenceFloor
     * gives on the frontend: a 600-player qualifier and a 14-player store event
     * do not agree on what "a few decks" means.
     */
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
   * The cards worth knowing about right now, for a reader who has not picked
   * one yet.
   *
   * The card page answers "what does this card do"; it cannot be opened until
   * you already have a card in mind, which is the wrong way round for a new set
   * or a new week. So: what the field is running, what is beating the field,
   * and what the market has repriced.
   *
   * Main deck only, and by resolved `card_id` rather than by the decklist's
   * text, for the same reasons getCardMeta gives.
   */
  async getCardHighlights(
    filters: ListFilter[] = [],
    limit = HIGHLIGHT_LIMIT
  ): Promise<CardHighlightsReport> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const size = Math.max(1, Math.trunc(limit))

    /*
     * Split by archetype, not pooled over the field.
     *
     * The baseline has to be the one the card page will show once the reader
     * clicks the row - decks of the *same* archetypes that left the card out -
     * or the shortlist ranks cards by one number and the page they open states
     * another. Pooled over the field it also measured the wrong thing: a card
     * that only the strongest archetype plays scored as a great card, when all
     * it says is that the archetype is good.
     *
     * entry_stats collapses each entry to one row before the card slots are
     * joined on, and the distinct pair does the same on the other side: a card
     * a decklist repeats across two rows would otherwise count its entry's
     * games twice.
     */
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
         /*
          * Joined to entry_stats rather than read whole and narrowed by the
          * join below. Every other card query here does the same, and this one
          * did not: on a real archive it read every card slot ever recorded,
          * then merge-joined a million and a half rows against the handful of
          * entries actually in scope. The home page waited minutes for it.
          */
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

    // How many decklists a card needs before its edge is worth ranking, read
    // off the scope rather than picked; see minGamesToRead.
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

        // The card page's baseline, arrived at the same way and for the same
        // reasons: every archetype's rate shrunk toward the pooled one first, so
        // a two-game row cannot vote like a forty-game one, then weighted by the
        // card's own games so the answer is not about which archetypes exist.
        // See cardSummary.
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
   * What the market did to those cards over the last fortnight.
   *
   * Only cards somebody actually registered: the catalog reprices thousands of
   * pieces of cardboard a week, and a 40% swing on a card nobody plays is not
   * news about the meta. A floor on the starting price is there for the same
   * reason - a card going from 10 to 25 cents is the largest move on the table
   * in percentage terms and the smallest in money.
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

    // One rate for both ends of the move, so the line is about the card rather
    // than about the euro; see CurrencyManager.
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

  /**
   * Every reading kept for the card, oldest first.
   *
   * Deliberately outside the tournament filters: a price is a fact about the
   * market on a day, and narrowing it to the set or format a reader happens to
   * be looking at would not change it, only shorten it.
   */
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

  /**
   * Inclusion per week: of the decks the scope holds that week, how many ran
   * the card.
   *
   * Kept to the whole field rather than split by archetype because the reading
   * it exists for - is this card on the way in or on the way out - is a
   * property of the format, and a per-archetype split has too few decks a week
   * to show one.
   */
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

  /**
   * How much of the scope the numbers on the page were actually computed from.
   *
   * Only the tournament filters apply: a cut narrows which decks are counted
   * inside an event, and an event does not become less imported because the
   * reader asked for its top 8.
   */
  async getCoverage(filters: ListFilter[] = []): Promise<CoverageReport> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)

    /*
     * A lateral join rather than two grouped subqueries: both counts are read
     * off the same pass over an event's entries, and the outer query then has
     * one row per event to aggregate however it likes.
     */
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
                /*
                 * The three ways an entry can be short of a whole list, kept
                 * apart because they are three different people's business: the
                 * player who never published one, the list melee rejected, and
                 * the one we read short.
                 */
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

    /*
     * The class name, not the label: a run that finished was written by the job
     * itself, and the job knows itself by its class. The row a dispatch writes
     * carries the human label and is still queued, which is not what "last
     * updated" means.
     */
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

/**
 * The card's own line, over every archetype at once.
 *
 * Kept out of the manager because it is arithmetic over rows already fetched
 * and reads better next to the weighting rule it exists to apply.
 */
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

  /*
   * The baseline is standardised on the card's own archetype mix, and every
   * archetype's rate is shrunk toward the pooled one first.
   *
   * Both steps are load-bearing and were found the hard way. A plain average
   * of the per-archetype rates read a staple as +24 points, because most
   * archetypes have one or two decks that left the card out and a deck that
   * went 0-2 contributes a 0% as loudly as one with forty games contributes a
   * 51%. Shrinking first stops a two-game row from voting like a forty-game
   * one; weighting by the card's own games afterwards stops the answer from
   * being about which archetypes happen to exist.
   */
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

  const cutEntries = total('cutEntriesWith')
  const cutMade = total('cutMadeWith')
  const fieldEntries = total('cutEntries')
  const fieldMade = total('cutMade')
  const conversionPrior = shrinkage(
    rows.map((row) => ({ successes: num(row, 'cutMade'), trials: num(row, 'cutEntries') }))
  )

  return {
    archetypes: archetypes.length,
    totalArchetypes: rows.length,
    averageCopies: decks > 0 ? round2(copyWeight / decks) : 0,
    playsetPercentage: decks > 0 ? round2((total('playsetDecks') / decks) * 100) : 0,
    games,
    winPercentage: round2(winPercentage),
    withoutWinPercentage: withoutWinPercentage === null ? null : round2(withoutWinPercentage),
    delta: withoutWinPercentage === null ? null : round2(winPercentage - withoutWinPercentage),
    conversionEntries: cutEntries,
    conversionMade: cutMade,
    rawConversionPercentage: cutEntries > 0 ? round2((cutMade / cutEntries) * 100) : null,
    conversionPercentage:
      cutEntries > 0 ? round2(shrink(cutMade, cutEntries, conversionPrior) * 100) : null,
    fieldConversionPercentage: fieldEntries > 0 ? round2((fieldMade / fieldEntries) * 100) : null,
  }
}
