import type { DecklistData } from '#constants/matches'

export const FORMATS = ['Limited', 'Eternal', 'Premier'] as const

/**
 * The format "the meta" means when nobody says which.
 *
 * The frontend seeds its filter bar with the same word through `$shared`; a
 * report that defaulted to everything ever played would describe no format
 * anyone is preparing for.
 */
export const DEFAULT_FORMAT = 'Premier'

export type Format = (typeof FORMATS)[number]

export type LeaderboardEntry = {
  rank: number
  playerName: string
  /** What melee looks an account up by; most people show it as their name, some do not. */
  username?: string | null
  leader: string
  base: string
  decklistUrl?: string | null
  /**
   * The list itself, when it was fetched.
   *
   * The standings are the only place some tournaments publish a decklist at all:
   * whether the pairing rows carry one is an organizer's setting, and where it is
   * off the cards reached nobody - the URL was stored and the list never landed
   * on an entry. Carrying it here is what closes that.
   */
  decklistData?: DecklistData | null
  /** melee avatar, when the player has uploaded one; see ScraperManager. */
  profileImageUrl?: string | null
}
