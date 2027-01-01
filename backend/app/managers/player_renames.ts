/** One line of a tournament's standings, with the names melee shows today. */
export type NamedRow = {
  name: string
  username: string | null
  rank: number | null
  /** Won, lost and drawn: `5-2-0`. */
  record: string | null
  decklistIds: string[]
}

/** The same, with the player of ours who goes by that name, if there is one. */
export type KnownRow = NamedRow & { playerId: number | null }

/** What we have of the same tournament, under the names of when it was imported. */
export type StoredEntry = {
  playerId: number
  rank: number | null
  record: string
  decklistId: string | null
}

/** `byDeck` is the certain kind: the very same decklist, not only the same result. */
export type Renamed = { playerId: number; row: KnownRow; byDeck: boolean }

/**
 * Who changed name since a tournament was imported.
 *
 * Whoever is in both lists has kept theirs. What is left on one side are names we never saw
 * there, on the other players melee no longer knows by the name we have: a pair with the
 * same decklist, or with the same rank and the same record, is one person.
 */
export function renamedIn(rows: KnownRow[], entries: StoredEntry[]): Renamed[] {
  const listed = new Set(rows.map((row) => row.playerId))
  const entered = new Set(entries.map((entry) => entry.playerId))
  const missing = entries.filter((entry) => !listed.has(entry.playerId))
  const unknown = rows.filter((row) => row.playerId === null || !entered.has(row.playerId))

  const renamed: Renamed[] = []
  for (const row of unknown) {
    if (!isName(row.name)) continue

    const byDeck = missing.filter((entry) => sameDeck(row, entry))
    const byResult = missing.filter((entry) => sameResult(row, entry))
    const matches = byDeck.length > 0 ? byDeck : byResult
    // Two candidates are none: nothing says which of them it is.
    if (matches.length !== 1) continue

    renamed.push({ playerId: matches[0].playerId, row, byDeck: byDeck.length > 0 })
  }
  return withoutDisputes(renamed)
}

const sameDeck = (row: NamedRow, entry: StoredEntry) =>
  entry.decklistId !== null && row.decklistIds.includes(entry.decklistId)

const sameResult = (row: NamedRow, entry: StoredEntry) =>
  row.rank !== null && row.rank === entry.rank && row.record === entry.record

/** What the scrape writes for a blank name, and for the empty chair. */
const isName = (name: string) => name !== 'Unknown' && name !== 'BYE'

/** One of our players cannot have become two people. */
function withoutDisputes(renamed: Renamed[]): Renamed[] {
  const claims = new Map<number, number>()
  for (const { playerId } of renamed) claims.set(playerId, (claims.get(playerId) ?? 0) + 1)
  return renamed.filter(({ playerId }) => claims.get(playerId) === 1)
}

/**
 * Whether what a player played is all in the list melee gives of one account. It leaves a
 * tournament out at times, so one may be missing, or one in ten of who played many.
 */
export function playedAs(account: Set<number>, tournaments: number[]): boolean {
  const missing = tournaments.filter((number) => !account.has(number)).length
  const tolerated = Math.max(1, Math.floor(tournaments.length / 10))
  return missing < tournaments.length && missing <= tolerated
}
