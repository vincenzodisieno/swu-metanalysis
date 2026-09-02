/**
 * How a copy was printed, which is a property of the object rather than of the
 * card.
 *
 * The publisher prints each card plain and foil, and prints a hyperspace run
 * with different art that is itself available foil. A collector who owns the
 * hyperspace foil owns something a standard copy cannot stand in for, so the
 * four are counted apart - in the collection and in what gets lent.
 */
export const CARD_FINISHES = ['standard', 'foil', 'hyperspace', 'hyperfoil'] as const

export type CardFinish = (typeof CARD_FINISHES)[number]

export const CARD_FINISH_LABELS: Record<CardFinish, string> = {
  standard: 'Standard',
  foil: 'Foil',
  hyperspace: 'Hyperspace',
  hyperfoil: 'Hyperspace Foil',
}
