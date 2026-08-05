export const FORMATS = ['Limited', 'Eternal', 'Premier'] as const

export type Format = (typeof FORMATS)[number]

export type LeaderboardEntry = {
  rank: number
  playerName: string
  leader: string
  base: string
  decklistUrl?: string | null
  /** melee avatar, when the player has uploaded one; see ScraperManager. */
  profileImageUrl?: string | null
}
