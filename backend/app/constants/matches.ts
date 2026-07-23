import type { BaseArchetype } from '#constants/star_wars'

export const WINNERS = ['player', 'opponent', 'draw'] as const

export type Winner = (typeof WINNERS)[number]

export type CardData = {
  name: string
  quantity: number
}

export type DecklistData = {
  leader: string
  base: BaseArchetype
  mainDeck: CardData[]
  sideboard: CardData[]
}
