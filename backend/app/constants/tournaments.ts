import type { BaseArchetype } from '#constants/star_wars'

export const FORMATS = ['Limited', 'Eternal', 'Premier'] as const

export type Format = (typeof FORMATS)[number]

export type LeaderboardEntry = {
  rank: number
  playerName: string
  leader: string
  base: BaseArchetype
  decklistUrl?: string | null
}
