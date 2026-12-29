export const WINNERS = ['player', 'opponent', 'draw'] as const

export type Winner = (typeof WINNERS)[number]

export type MatchResult = 'win' | 'loss' | 'draw'

export type MatchRecord = { wins: number; losses: number; draws: number }

/**
 * A round as the tournament counts it in a player's record.
 *
 * A round with no opponent is a bye, and a bye is awarded as a win. The import
 * stores most of them as 0-0-0 draws, because melee names no winner at a table
 * of one, so a record read off `winner` alone turned every bye into a draw.
 *
 * The record only: in the percentages a bye counts for nothing, being a fact
 * about the pairings rather than about the deck.
 */
export function matchResult(match: {
  winner: Winner
  opponentEntryId: number | null
}): MatchResult {
  if (match.opponentEntryId === null || match.winner === 'player') return 'win'
  return match.winner === 'opponent' ? 'loss' : 'draw'
}

/** The same three counts out of a query, over the rows of `matches` it reads as `alias`. */
export const recordSql = (alias: string): MatchRecordSql => ({
  wins: `count(${alias}.id) filter (
    where ${alias}.winner = 'player' or ${alias}.opponent_entry_id is null)::int`,
  losses: `count(${alias}.id) filter (
    where ${alias}.winner = 'opponent' and ${alias}.opponent_entry_id is not null)::int`,
  draws: `count(${alias}.id) filter (
    where ${alias}.winner = 'draw' and ${alias}.opponent_entry_id is not null)::int`,
})

type MatchRecordSql = Record<keyof MatchRecord, string>

/**
 * Whether a match says anything about the decks and the players in it, over the rows of
 * `matches` a query reads as `alias`: somebody was there to be met, and a game was won.
 *
 * Two players may agree on a draw before their first game, and four draws in ten are made
 * that way, most of them in the last two rounds. Melee writes them as three drawn
 * games. Like a bye it is a fact about the tournament: it stays in the record, where it
 * gives its point, and out of every count a statistic rests on.
 */
export const playedSql = (alias: string) =>
  `(${alias}.opponent_entry_id is not null and ${alias}.wins + ${alias}.losses > 0)`

const MIRRORED: Record<Winner, Winner> = { player: 'opponent', opponent: 'player', draw: 'draw' }

/**
 * Every entry's record from the `original` rows alone, each read from both of
 * its sides. Handed every row instead, it would count each match twice.
 */
export function recordsFromOriginals(
  originals: { entryId: number | null; opponentEntryId: number | null; winner: Winner }[]
): Map<number, MatchRecord> {
  const records = new Map<number, MatchRecord>()
  const tally = (entryId: number, result: MatchResult) => {
    const record = records.get(entryId) ?? { wins: 0, losses: 0, draws: 0 }
    if (result === 'win') record.wins += 1
    else if (result === 'loss') record.losses += 1
    else record.draws += 1
    records.set(entryId, record)
  }

  for (const match of originals) {
    if (match.entryId !== null) tally(match.entryId, matchResult(match))
    if (match.opponentEntryId !== null) {
      tally(
        match.opponentEntryId,
        matchResult({ winner: MIRRORED[match.winner], opponentEntryId: match.entryId })
      )
    }
  }
  return records
}

export const DECK_ZONES = ['main', 'side'] as const

export type DeckZone = (typeof DECK_ZONES)[number]

export type CardData = {
  name: string
  quantity: number
  /**
   * How melee identifies the printing, where the page gave a link for it.
   *
   * The name is what a player typed; this is what melee resolved it to. See
   * meleeSlug.
   */
  slug?: string | null
}

/**
 * What a decklist page said about itself, beyond the cards.
 *
 * `complete`   the cards we read match the count melee declares
 * `partial`    they do not - the page was read, something is missing
 * `invalid`    melee marks the list Not Valid
 * `absent`     no list to read: never published, or the page gave nothing
 */
export const DECK_STATES = ['complete', 'partial', 'invalid', 'absent'] as const

export type DeckState = (typeof DECK_STATES)[number]

export type DecklistData = {
  leader: string
  base: string
  /** How melee identifies the two, where the page linked them. See meleeSlug. */
  leaderSlug?: string | null
  baseSlug?: string | null
  mainDeck: CardData[]
  sideboard: CardData[]
  state: DeckState
  /**
   * The counts melee prints in the header, which are its own tally rather than
   * ours. Null where the page did not carry them.
   */
  declared: { main: number; side: number } | null
}

/**
 * Whether a list in this state can be trusted to have named its own archetype.
 *
 * A list melee accepted has a leader in the Leader slot, because melee checked.
 * One it rejects has whatever the player put there - a real archive row names
 * `0-0-0 | Translation and Torture` as its leader, which is a unit, and a base
 * of `47, Exclamation:`, which is nothing. Keeping those would invent an
 * archetype out of a list that is explicitly not a deck.
 *
 * So a rejected list keeps its names only where the catalog agrees they are a
 * leader and a base. This is not the rule for a *title*, where a leader is
 * accepted without resolving at all: titles arrive in other languages and with
 * typos, and refusing those would lose real decks. Here the list itself has
 * already been called wrong by the site that hosts it.
 */
export const namesArchetype = (state: DeckState, cardType: string | null | undefined): boolean =>
  state !== 'invalid' || cardType === 'Leader' || cardType === 'Base'

/**
 * How long a leader and a base can be before a string is not naming one.
 *
 * Measured against the catalog rather than guessed: the longest leader written
 * as "Name, Subtitle" is 49 characters and the longest base is 29. The margin is
 * for a set that prints a longer one; past it, the string is not a card.
 */
export const LEADER_LIMIT = 70
export const BASE_LIMIT = 45

/**
 * Whether a string can be a card name at all.
 *
 * Used on the two places a name arrives without the catalog vouching for it:
 * the decklist title, which the player writes, and the archetype already stored
 * for an entry whose list turned out to say nothing.
 *
 * The tests are structural, not semantic, and deliberately so: a leader is not
 * required to resolve against the catalog. They arrive spelled in other
 * languages and with typos, and refusing those would throw away real decks to
 * catch a few fake ones. What is refused is only what no card can be - nothing
 * in the catalog contains an ampersand, and nothing is that long. One real
 * archive row put nine hundred characters of card list in the leader.
 */
export function looksLikeCardName(value: string, limit: number): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= limit && !trimmed.includes('&')
}

/**
 * What melee writes for a list nobody named, in the languages it offers.
 *
 * A player who registers without typing a name gets the literal word, and it
 * arrives where a leader belongs. Read as one it became the single most played
 * "leader" on the site - 371 decks across 182 events, all of them decks nobody
 * published. `Lista de baraja` is the same thing in Spanish, and it reached the
 * archive too.
 *
 * Shared rather than kept in the scraper, because it is a fact about the name
 * and not about the scrape: a pass over what is already stored has to know it.
 */
const UNNAMED_DECK = new Set([
  'decklist',
  'deck',
  'deck list',
  'untitled',
  'n/a',
  'none',
  'lista de baraja',
  'lista mazzo',
  'liste de deck',
  'sin nombre',
  'senza nome',
  'sans nom',
  'ohne namen',
])

export const isUnnamedDeck = (value: string): boolean =>
  UNNAMED_DECK.has(value.trim().toLowerCase())
