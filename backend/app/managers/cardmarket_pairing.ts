import { cardKey } from '#constants/cards'
import { DEFAULT_VARIANT, type PriceVariant } from '#constants/prices'
import { TOKEN_TYPES } from '#constants/star_wars'

/** One product of Cardmarket's catalogue file, as far as it is read. */
export type CardmarketProduct = { idProduct: number; name: string; idExpansion: number }

/** One line of its price guide: every figure twice, the second time for the foils. */
export type CardmarketQuote = { idProduct: number } & Partial<Record<string, number | null>>

export type CatalogCard = {
  id: number
  set: string
  name: string
  subtitle: string | null
  type: string
  /** The printing the card row itself is: `Standard` in an expansion, `Weekly Play` in a promo set. */
  variantType: string
  /** Every printing the publisher lists for it. */
  printings: string[]
}

export type CardmarketFigures = {
  low: number | null
  average: number | null
  trend: number | null
  avg1: number | null
  avg7: number | null
  avg30: number | null
}

export type CardmarketPrice = {
  cardId: number
  variant: PriceVariant
  productId: number
  figures: CardmarketFigures
}

export type CardmarketPairing = {
  prices: CardmarketPrice[]
  /** Which expansions were taken for which set, the set's own first and its special art second. */
  expansions: { set: string; ids: number[] }[]
  /** Cards of a recognised set that no product answers for. */
  unmatched: number
}

/**
 * Finds the card behind every price of Cardmarket's guide.
 *
 * The files carry a product's name and its expansion, but neither the collector number nor
 * which printing it is. So an expansion is recognised by the names in it, a card by its own,
 * and a printing by the finish it is sold in and by the order the products were entered.
 * What cannot be told for certain is left without a price rather than given another's.
 */
export function pairCardmarket(
  products: CardmarketProduct[],
  quotes: CardmarketQuote[],
  cards: CatalogCard[]
): CardmarketPairing {
  const quoteOf = new Map(quotes.map((quote) => [quote.idProduct, quote]))
  const offers = products.map((product) => offerOf(product, quoteOf.get(product.idProduct)))
  const byExpansion = groupBy(offers, (offer) => offer.expansion)
  const bySet = groupBy(
    cards.filter((card) => !isToken(card)),
    (card) => card.set
  )

  const expansions = recogniseExpansions(byExpansion, bySet)
  const prices: CardmarketPrice[] = []
  let unmatched = 0

  for (const { set, ids } of expansions) {
    const own = groupByName(byExpansion.get(ids[0])!)
    const special = ids.length > 1 ? byExpansion.get(ids[1])! : []
    const cardsByName = groupBy(bySet.get(set)!, nameOfCard)

    for (const [name, namesakes] of cardsByName) {
      const sold = own.get(name)
      if (!sold) unmatched += namesakes.length
      else if (isOneCard(namesakes, sold)) {
        for (const card of namesakes) prices.push(...ownPrintings(card, sold, own))
      }
    }
    prices.push(...specialPrintings(special, cardsByName))
  }

  prices.push(...lonePromos(byExpansion, bySet, expansions))
  return { prices, expansions, unmatched }
}

/**
 * The expansions whose names are a set's names, both ways round: an expansion of promos has
 * nothing but names of the set, and a tenth of them. The lowest id is the set's own, and the
 * one after it is where Cardmarket files the special art (`Jump to Lightspeed: Extras`).
 */
function recogniseExpansions(
  byExpansion: Map<number, Offer[]>,
  bySet: Map<string, CatalogCard[]>
): { set: string; ids: number[] }[] {
  const recognised: { set: string; ids: number[] }[] = []

  for (const [set, cards] of bySet) {
    const ours = new Set(cards.map(nameOfCard))
    const ids: number[] = []
    for (const [expansion, offers] of byExpansion) {
      const theirs = new Set(offers.map((offer) => offer.name))
      const shared = [...ours].filter((name) => theirs.has(name)).length
      const isTheSame =
        shared >= ours.size * SAME_NAMES && shared >= theirs.size * SAME_NAMES && shared >= FEWEST
      if (isTheSame) ids.push(expansion)
    }
    if (ids.length > 0) recognised.push({ set, ids: ids.sort((a, b) => a - b).slice(0, 2) })
  }

  return recognised
}

/**
 * Whether a name stands for one thing on both sides. A starter box prints one card under two
 * numbers and they cost the same, but the prizes of a tournament are one card in several
 * tiers, from the one everybody gets to the champion's, and nothing here says which is which.
 */
function isOneCard(namesakes: CatalogCard[], sold: Offer[]): boolean {
  const isPrize = namesakes.some((card) => !PLAIN_PRINTINGS.includes(card.variantType))
  return !isPrize || (namesakes.length === 1 && sold.length === 1)
}

/** The printing of the card itself, plain and foil. */
function ownPrintings(
  card: CatalogCard,
  sold: Offer[],
  expansion: Map<string, Offer[]>
): CardmarketPrice[] {
  const { plain, foil } = bothFinishes(sold, foilsAreProducts(expansion))
  const prices = [priceOf(card, DEFAULT_VARIANT, plain, 'plain')]
  if (card.printings.includes(`${card.variantType} Foil`)) {
    prices.push(priceOf(card, 'Standard Foil', foil, 'foil'))
  }
  return prices.filter((price) => price !== null)
}

function specialPrintings(
  offers: Offer[],
  cardsByName: Map<string, CatalogCard[]>
): CardmarketPrice[] {
  const byName = groupByName(offers)
  const separate = foilsAreProducts(byName)
  const foilRun = hyperspaceFoilRun(byName, cardsByName)
  const prices: (CardmarketPrice | null)[] = []

  for (const [name, sold] of byName) {
    const namesakes = cardsByName.get(name)
    if (namesakes?.length !== 1) continue

    const [card] = namesakes
    if (card.type === 'Leader') prices.push(...leaderPrintings(card, sold))
    else if (sold.length === PRESTIGE_PRODUCTS)
      prices.push(...prestigePrintings(card, sold, foilRun))
    else prices.push(...hyperspacePrintings(card, sold, separate))
  }

  return prices.filter((price) => price !== null)
}

function hyperspacePrintings(card: CatalogCard, sold: Offer[], separate: boolean) {
  const { plain, foil } = bothFinishes(sold, separate)
  return [
    priceOf(card, 'Hyperspace', plain, 'plain'),
    card.printings.includes('Hyperspace Foil')
      ? priceOf(card, 'Hyperspace Foil', foil, 'foil')
      : null,
  ]
}

/** A leader's showcase is always foil and its hyperspace never is: the finish tells them apart. */
function leaderPrintings(card: CatalogCard, sold: Offer[]) {
  const plain = sold.filter((offer) => offer.finish === 'plain')
  const foil = sold.filter((offer) => offer.finish !== 'plain')
  return [
    plain.length === 1 ? priceOf(card, 'Hyperspace', plain[0], 'plain') : null,
    foil.length === 1 ? priceOf(card, 'Showcase', foil[0], 'foil') : null,
  ]
}

/**
 * The five special printings of the cards that have a prestige frame.
 *
 * Two are plain, the hyperspace and then the prestige. Of the three foils the hyperspace one
 * was entered together with everybody else's, so it is the one standing among them; the
 * other two follow in the same order in every set, the prestige and then the serialized.
 */
function prestigePrintings(card: CatalogCard, sold: Offer[], foilRun: number[]) {
  const plain = sold.filter((offer) => offer.finish === 'plain')
  const foils = sold.filter((offer) => offer.finish !== 'plain')
  if (plain.length !== 2) {
    // The first ever entered is the hyperspace, whatever became of the others.
    return [sold[0].finish === 'plain' ? priceOf(card, 'Hyperspace', sold[0], 'plain') : null]
  }

  const byDistance = [...foils].sort(
    (a, b) => distanceTo(foilRun, a.productId) - distanceTo(foilRun, b.productId)
  )
  const [hyperspace] = byDistance
  const [prestige, serialized] = foils.filter((offer) => offer !== hyperspace)
  const inOrder = !isDearer(prestige, serialized)

  return [
    priceOf(card, 'Hyperspace', plain[0], 'plain'),
    priceOf(card, 'Standard Prestige', plain[1], 'plain'),
    priceOf(card, 'Hyperspace Foil', hyperspace, 'foil'),
    inOrder ? priceOf(card, 'Foil Prestige', prestige, 'foil') : null,
    inOrder ? priceOf(card, 'Serialized Prestige', serialized, 'foil') : null,
  ]
}

/** The ids of the foil hyperspaces nobody can mistake: of cards with those two printings only. */
function hyperspaceFoilRun(
  byName: Map<string, Offer[]>,
  cardsByName: Map<string, CatalogCard[]>
): number[] {
  const run: number[] = []
  for (const [name, sold] of byName) {
    const isLeader = cardsByName.get(name)?.[0].type === 'Leader'
    if (sold.length === 2 && !isLeader) run.push(sold[1].productId)
  }
  return run
}

/**
 * The promos of the years, whose expansions mix several of our sets. A name alone settles one
 * only when a single product and a single card carry it: a prize card is sold in five tiers.
 */
function lonePromos(
  byExpansion: Map<number, Offer[]>,
  bySet: Map<string, CatalogCard[]>,
  recognised: { set: string; ids: number[] }[]
): CardmarketPrice[] {
  const knownSets = new Set(recognised.map(({ set }) => set))
  const knownIds = new Set(recognised.flatMap(({ ids }) => ids))
  const otherOffers = [...byExpansion].flatMap(([id, offers]) => (knownIds.has(id) ? [] : offers))
  const otherCards = [...bySet].flatMap(([set, cards]) => (knownSets.has(set) ? [] : cards))
  const offersByName = groupByName(otherOffers)

  const prices: (CardmarketPrice | null)[] = []
  for (const [name, cards] of groupBy(otherCards, nameOfCard)) {
    const sold = offersByName.get(name)
    if (cards.length !== 1 || cards[0].printings.length > 1 || sold?.length !== 1) continue

    const isFoil = sold[0].finish === 'foil'
    prices.push(
      priceOf(cards[0], isFoil ? 'Standard Foil' : 'Standard', sold[0], isFoil ? 'foil' : 'plain')
    )
  }
  return prices.filter((price) => price !== null)
}

/**
 * Which product to read each finish from.
 *
 * Through Twilight one product is quoted in both finishes, and from Jump to Lightspeed the
 * foil is a product of its own - where a plain figure is somebody's mistaken listing. Several
 * products for one finish are a base with a different token on its back: the cheapest is what
 * a copy costs.
 */
function bothFinishes(sold: Offer[], separate: boolean) {
  const plainOnly = sold.filter((offer) => offer.finish === 'plain')
  const others = sold.filter((offer) => offer.finish !== 'plain')
  const plain = separate && plainOnly.length > 0 ? plainOnly : sold
  return { plain: cheapest(plain, 'plain'), foil: cheapest(others, 'foil') }
}

/** Whether the expansion sells most of its cards as two products or more. */
function foilsAreProducts(byName: Map<string, Offer[]>): boolean {
  const several = [...byName.values()].filter((sold) => sold.length > 1).length
  return several > byName.size / 2
}

/** A product with what it is quoted at, and what that says about its finish. */
type Offer = {
  productId: number
  expansion: number
  name: string
  plain: CardmarketFigures
  foil: CardmarketFigures
  /** `both` is one product sold in two finishes; `unquoted` is one nobody has ever sold. */
  finish: 'plain' | 'foil' | 'both' | 'unquoted'
}

function offerOf(product: CardmarketProduct, quote: CardmarketQuote | undefined): Offer {
  const plain = figuresOf(quote, '')
  const foil = figuresOf(quote, '-foil')
  return {
    productId: product.idProduct,
    expansion: product.idExpansion,
    name: nameKey(product.name),
    plain,
    foil,
    finish: finishOf(plain, foil),
  }
}

function finishOf(plain: CardmarketFigures, foil: CardmarketFigures): Offer['finish'] {
  if (hasSold(foil)) return hasSold(plain) ? 'both' : 'foil'
  if (foil.low !== null) return 'foil'
  return hasSold(plain) || plain.low !== null ? 'plain' : 'unquoted'
}

const hasSold = (figures: CardmarketFigures) =>
  figures.trend !== null || figures.avg30 !== null || figures.avg7 !== null

function figuresOf(quote: CardmarketQuote | undefined, suffix: string): CardmarketFigures {
  // A figure nobody has is a null in some columns and a zero in others.
  const read = (name: string) => quote?.[`${name}${suffix}`] || null
  return {
    low: read('low'),
    average: read('avg'),
    trend: read('trend'),
    avg1: read('avg1'),
    avg7: read('avg7'),
    avg30: read('avg30'),
  }
}

function priceOf(
  card: CatalogCard,
  variant: PriceVariant,
  offer: Offer | undefined,
  finish: 'plain' | 'foil'
): CardmarketPrice | null {
  if (!offer || worth(offer[finish]) === null) return null
  return { cardId: card.id, variant, productId: offer.productId, figures: offer[finish] }
}

/**
 * What a copy costs: the average of the last week's sales.
 *
 * Not the trend, the figure Cardmarket shows first: it breaks at times, and quotes at two
 * cents a card that sold at six euro the same day. One day's average follows a single sale,
 * and a month's arrives late on a card that moves.
 *
 * A week without sales repeats the month's average, which on a dear card may come from one
 * sale nobody would match today: the cheapest copy on offer says more. Not on a cheap one,
 * where the cheapest is a worn copy at two cents.
 */
export function costOf({ low, trend, avg7, avg30 }: CardmarketFigures): number | null {
  const isDearAndUnsold = avg7 !== null && avg7 === avg30 && avg7 >= DEAR
  if (isDearAndUnsold && low !== null && low < avg7) return low
  return avg7 ?? avg30 ?? trend
}

const DEAR = 5

/** The same, for a product nobody has sold yet: enough to tell one product from another. */
const worth = (figures: CardmarketFigures) => costOf(figures) ?? figures.low

function cheapest(offers: Offer[], finish: 'plain' | 'foil'): Offer | undefined {
  let best: Offer | undefined
  for (const offer of offers) {
    const price = worth(offer[finish])
    if (price === null) continue
    if (!best || price < worth(best[finish])!) best = offer
  }
  return best
}

function isDearer(one: Offer, other: Offer): boolean {
  const [a, b] = [worth(one.foil), worth(other.foil)]
  return a !== null && b !== null && a > b
}

/** How far an id is from the closest of a list. */
const distanceTo = (ids: number[], id: number) =>
  Math.min(...ids.map((other) => Math.abs(other - id)))

const isToken = (card: CatalogCard) => (TOKEN_TYPES as readonly string[]).includes(card.type)

const nameOfCard = (card: CatalogCard) =>
  nameKey(card.subtitle ? `${card.name} ${card.subtitle}` : card.name)

/** Accents are written on one side and not on the other. */
const nameKey = (name: string) => cardKey(name.normalize('NFD').replace(/\p{Mark}/gu, ''))

function groupByName(offers: Offer[]): Map<string, Offer[]> {
  // By id, which is the order they were entered in and the only one the files keep.
  return groupBy(
    [...offers].sort((a, b) => a.productId - b.productId),
    (offer) => offer.name
  )
}

function groupBy<Item, Key>(items: Item[], keyOf: (item: Item) => Key): Map<Key, Item[]> {
  const groups = new Map<Key, Item[]>()
  for (const item of items) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}

/** A set and its expansion never agree on every name: tokens, and a promo filed with the set. */
const SAME_NAMES = 0.9

/** What a card row is outside the prizes: a set's own printing, or its weekly play one. */
const PLAIN_PRINTINGS = ['Standard', 'Weekly Play']

/** Under this many shared names, two promo sets of six cards look like each other. */
const FEWEST = 15

/** Hyperspace and prestige in two finishes each, and the serialized. */
const PRESTIGE_PRODUCTS = 5
