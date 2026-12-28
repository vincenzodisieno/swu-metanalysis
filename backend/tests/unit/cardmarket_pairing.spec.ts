import { test } from '@japa/runner'
import {
  costOf,
  pairCardmarket,
  type CardmarketProduct,
  type CardmarketQuote,
  type CatalogCard,
} from '#managers/cardmarket_pairing'

const OWN = 100
const EXTRAS = 101

/** Enough other cards for the expansion to be recognised as the set. */
const FILLERS = Array.from({ length: 20 }, (_, index) => `Filler ${index}`)

type Sold = { name: string; expansion?: number; plain?: number; foil?: number }

let nextId = 1
const cardOf = (name: string, over: Partial<CatalogCard> = {}): CatalogCard => ({
  id: nextId++,
  set: 'AAA',
  name,
  subtitle: null,
  type: 'Unit',
  variantType: 'Standard',
  printings: ['Standard', 'Standard Foil', 'Hyperspace', 'Hyperspace Foil'],
  ...over,
})

/** Products get their ids in the order they are written, which is what the pairing reads. */
function filesOf(sold: Sold[]) {
  const products: CardmarketProduct[] = []
  const quotes: CardmarketQuote[] = []
  for (const [index, { name, expansion = OWN, plain, foil }] of sold.entries()) {
    const idProduct = 1000 + index
    products.push({ idProduct, name, idExpansion: expansion })
    quotes.push({
      idProduct,
      'avg7': plain ?? null,
      'avg30': plain ?? null,
      'trend': plain ?? 0,
      'avg7-foil': foil ?? null,
      'avg30-foil': foil ?? null,
      'trend-foil': foil ?? 0,
    })
  }
  return { products, quotes }
}

function pricesOf(card: CatalogCard, sold: Sold[], others: CatalogCard[] = []) {
  const { products, quotes } = filesOf(sold)
  const { prices } = pairCardmarket(products, quotes, [card, ...others])
  const own = prices.filter((price) => price.cardId === card.id)
  return Object.fromEntries(own.map((price) => [price.variant, price.figures.avg7]))
}

const fillers = (over: Partial<CatalogCard> = {}) => FILLERS.map((name) => cardOf(name, over))
const oneProduct = FILLERS.map((name) => ({ name, plain: 1, foil: 2 }))
const twoProducts = FILLERS.flatMap((name) => [
  { name, plain: 1 },
  { name, foil: 2 },
])
const extras = FILLERS.flatMap((name) => [
  { name, expansion: EXTRAS, plain: 3 },
  { name, expansion: EXTRAS, foil: 4 },
])

test.group('Cardmarket prices finding their card', () => {
  test('one product quoted in both finishes is the plain card and its foil', ({ assert }) => {
    const card = cardOf('Vanguard Infantry')
    const sold = [...oneProduct, { name: 'Vanguard Infantry', plain: 0.1, foil: 0.4 }]
    assert.deepEqual(pricesOf(card, sold, fillers()), { 'Standard': 0.1, 'Standard Foil': 0.4 })
  })

  test('where foils are products of their own, a plain sale on one is a mistake', ({ assert }) => {
    const card = cardOf('Vanguard Infantry')
    const sold = [
      ...twoProducts,
      { name: 'Vanguard Infantry', plain: 0.1 },
      { name: 'Vanguard Infantry', plain: 9, foil: 0.4 },
    ]
    assert.deepEqual(pricesOf(card, sold, fillers()), { 'Standard': 0.1, 'Standard Foil': 0.4 })
  })

  test('a base sold with three tokens costs what the cheapest does', ({ assert }) => {
    const card = cardOf('Capital City', { type: 'Base', printings: ['Standard'] })
    const sold = [
      ...oneProduct,
      { name: 'Capital City', plain: 0.3 },
      { name: 'Capital City', plain: 0.05 },
      { name: 'Capital City', plain: 0.2 },
    ]
    assert.deepEqual(pricesOf(card, sold, fillers()), { Standard: 0.05 })
  })

  test("a leader's showcase is the foil of the two, whichever comes first", ({ assert }) => {
    const card = cardOf('Boba Fett', { subtitle: 'Daimyo', type: 'Leader' })
    const sold = [
      ...twoProducts,
      ...extras,
      { name: 'Boba Fett, Daimyo', expansion: EXTRAS, foil: 200 },
      { name: 'Boba Fett, Daimyo', expansion: EXTRAS, plain: 2 },
      { name: 'Boba Fett, Daimyo', plain: 0.5 },
    ]
    assert.deepEqual(pricesOf(card, sold, fillers()), {
      Standard: 0.5,
      Hyperspace: 2,
      Showcase: 200,
    })
  })

  test('the hyperspace foil is the one entered among the others, not one of the prestige', ({
    assert,
  }) => {
    const card = cardOf('Qi\u2019ra')
    const five = [
      { name: 'Qi\u2019ra', expansion: EXTRAS, plain: 5 },
      { name: 'Qi\u2019ra', expansion: EXTRAS, foil: 8 },
    ]
    const later = [
      { name: 'Qi\u2019ra', expansion: EXTRAS, plain: 20 },
      { name: 'Qi\u2019ra', expansion: EXTRAS, foil: 60 },
      { name: 'Qi\u2019ra', expansion: EXTRAS, foil: 700 },
    ]
    const gap = Array.from({ length: 40 }, (_, index) => ({
      name: `Sealed ${index}`,
      expansion: 999,
    }))
    const sold = [...twoProducts, { name: 'Qi\u2019ra', plain: 1 }, ...extras, ...five]
    assert.deepEqual(pricesOf(card, [...sold, ...gap, ...later], fillers()), {
      'Standard': 1,
      'Hyperspace': 5,
      'Hyperspace Foil': 8,
      'Standard Prestige': 20,
      'Foil Prestige': 60,
      'Serialized Prestige': 700,
    })
  })

  test('two tiers of one prize are left without a price', ({ assert }) => {
    const prize = { set: 'P26', printings: ['SQ Top 8'] }
    const card = cardOf('Chopper', { ...prize, variantType: 'SQ Top 8' })
    const champion = cardOf('Chopper', { ...prize, variantType: 'SQ Champion' })
    const sold = [...oneProduct, { name: 'Chopper', plain: 3 }]
    assert.deepEqual(pricesOf(card, sold, [champion, ...fillers(prize)]), {})
  })

  test('an expansion of strangers is nobody, and tokens are never priced', ({ assert }) => {
    const card = cardOf('Vanguard Infantry')
    const strangers = FILLERS.map((name) => ({ name: `Other ${name}`, plain: 1 }))
    const sold = [...strangers, { name: 'Vanguard Infantry', plain: 5 }]
    assert.deepEqual(pricesOf(card, sold, fillers()), {})

    const token = cardOf('Experience', { type: 'Token Upgrade' })
    assert.deepEqual(
      pricesOf(token, [...oneProduct, { name: 'Experience', plain: 1 }], fillers()),
      {}
    )
  })
})

test.group('What a copy costs on Cardmarket', () => {
  const figures = { low: 0.02, average: null, trend: 0.38, avg1: 1.45, avg7: 0.53, avg30: 0.54 }

  test('the average of the week, whatever the trend and the last day say', ({ assert }) => {
    assert.equal(costOf(figures), 0.53)
    assert.equal(costOf({ ...figures, trend: 0.02 }), 0.53)
  })

  test('a dear card that sold none this week costs what the cheapest is offered at', ({
    assert,
  }) => {
    assert.equal(costOf({ ...figures, low: 21.49, avg7: 96, avg30: 96 }), 21.49)
    // One nobody bids under: the average is still the best there is.
    assert.equal(costOf({ ...figures, low: 120, avg7: 96, avg30: 96 }), 96)
    // On a cheap one the lowest offer is a worn copy.
    assert.equal(costOf({ ...figures, low: 0.02, avg7: 0.5, avg30: 0.5 }), 0.5)
  })

  test('nobody has ever sold one', ({ assert }) => {
    assert.isNull(costOf({ ...figures, trend: null, avg1: null, avg7: null, avg30: null }))
  })
})
