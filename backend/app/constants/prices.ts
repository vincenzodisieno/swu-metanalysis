/**
 * Where a price came from, and in what money.
 *
 * A price is only meaningful next to its market: the same card is a different
 * number in a US dollar market and a European one, and neither is "the" price.
 * So the source travels with every figure rather than being assumed, and
 * adding a second marketplace is a new entry here, not a second column
 * everywhere a price is read.
 */
export const PRICE_SOURCES = ['tcgplayer'] as const

export type PriceSource = (typeof PRICE_SOURCES)[number]

export const PRICE_SOURCE_LABELS: Record<PriceSource, string> = {
  tcgplayer: 'TCGplayer',
}

export const PRICE_SOURCE_CURRENCY: Record<PriceSource, string> = {
  tcgplayer: 'USD',
}

/**
 * The finishes a printing is sold in.
 *
 * Foil is not a multiple of non-foil - it moves on its own supply - so the two
 * are separate rows rather than one price with a modifier.
 */
export const PRICE_VARIANTS = ['Normal', 'Foil'] as const

export type PriceVariant = (typeof PRICE_VARIANTS)[number]

/**
 * The figure a single card is quoted at when only one can be shown.
 *
 * Market is what copies actually changed hands for, which is the honest answer
 * to "what does this cost"; the low is the cheapest listing, which is what a
 * buyer would actually pay when the source has no recent sales to report.
 */
export function headlinePrice(price: {
  market: number | null
  low: number | null
  mid: number | null
}): number | null {
  return price.market ?? price.low ?? price.mid
}
