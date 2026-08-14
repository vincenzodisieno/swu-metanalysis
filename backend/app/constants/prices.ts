/**
 * What prices are shown in, and what they are published in.
 *
 * TCGplayer quotes dollars and that is what gets stored; euro is what a reader
 * here counts in, so the conversion happens on the way out, at the European
 * Central Bank rate of the day the price belongs to. Storing the converted
 * figure instead would freeze one day's rate into the record.
 */
export const RATE_BASE = 'USD'
export const DISPLAY_CURRENCY = 'EUR'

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
 * The printings one card is sold as, and whether the finish is part of which
 * printing it is.
 *
 * The shop hangs a row of products off one card - the plain printing, the
 * hyperspace art, the prestige frame, a serialized run - and none is a
 * multiple of another: they move on their own supply, and a serialized copy
 * routinely runs a hundred times its plain twin.
 *
 * Named the way the publisher names its printings, not the way the shop names
 * its brackets, so a price and the printing it belongs to meet on one string
 * and the catalog can show each with its own art.
 *
 * `foils` says whether the shop sells that printing in two finishes. The plain
 * printing and the hyperspace do, so they are two rows each; showcase and
 * serialized are only ever printed foil, and appending the word to their name
 * would say nothing. Anything not listed here is a different card rather than
 * another printing of this one - a prize tier, a promo programme - and is left
 * where it belongs - the gold serialized run of Secrets of Power is a run
 * within a run, and six of its forty-two products have ever been quoted.
 * Keyed by the bracket the shop writes after the name.
 */
export const PRINTINGS: Record<string, { foils: boolean; plain: string; foil?: string }> = {
  '': { foils: true, plain: 'Standard', foil: 'Standard Foil' },
  'Hyperspace': { foils: true, plain: 'Hyperspace', foil: 'Hyperspace Foil' },
  'Prestige': { foils: true, plain: 'Standard Prestige', foil: 'Foil Prestige' },
  'Showcase': { foils: false, plain: 'Showcase' },
  'Serialized': { foils: false, plain: 'Serialized Prestige' },
}

/**
 * Every printing a price can be filed under, cheapest first, which is the
 * order they are quoted in.
 *
 * The finish moved over time and both eras have to be read. Through Twilight
 * the shop quoted foil against the plain product; from Jump to Lightspeed it
 * sells the foil as a product of its own, and the plain one carries no foil
 * quote at all. Prestige and serialized start there too. See printingVariant.
 */
export const PRICE_VARIANTS = [
  'Standard',
  'Standard Foil',
  'Hyperspace',
  'Hyperspace Foil',
  'Showcase',
  'Standard Prestige',
  'Foil Prestige',
  'Serialized Prestige',
] as const

export type PriceVariant = (typeof PRICE_VARIANTS)[number]

/** The plain printing: what a price means when only one can be shown. */
export const DEFAULT_VARIANT: PriceVariant = 'Standard'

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
