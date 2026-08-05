export const WINNERS = ['player', 'opponent', 'draw'] as const

export type Winner = (typeof WINNERS)[number]

export const DECK_ZONES = ['main', 'side'] as const

export type DeckZone = (typeof DECK_ZONES)[number]

export type CardData = {
  name: string
  quantity: number
}

export type DecklistData = {
  leader: string
  base: string
  mainDeck: CardData[]
  sideboard: CardData[]
}
