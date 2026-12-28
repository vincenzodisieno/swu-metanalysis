import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Card from '#models/card'
import CardPrice from '#models/card_price'
import CardPricePoint from '#models/card_price_point'
import CardVariant from '#models/card_variant'
import CollectionItem from '#models/collection_item'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import CardmarketManager, { type CardmarketFiles } from '#managers/cardmarket_manager'
import { cardKey } from '#constants/cards'
import { PRICE_SOURCE_CURRENCY, type PriceSource } from '#constants/prices'

/** A set code no real expansion uses, so the lookups read only these cards. */
const SET = 'QQM'
const EXPANSION = 900_001
let seq = 0

const dataOf = <T>(body: unknown): T => (body as { data: T }).data

async function card(name: string, printings = ['Standard']) {
  seq += 1
  const row = await Card.create({
    cardUid: `market-${Date.now()}-${seq}`,
    set: SET,
    number: String(seq),
    name,
    key: cardKey(name),
    nameKey: cardKey(name),
    type: 'Unit',
    aspects: [],
    arenas: [],
    traits: [],
    rarity: 'Uncommon',
    frontArt: 'https://example.org/front.png',
    mainSet: true,
    variantType: 'Standard',
  })
  const variants: CardVariant[] = []
  for (const variantType of printings) {
    variants.push(
      await CardVariant.create({
        cardId: row.id,
        cardUid: `${row.cardUid}-${variantType}`,
        set: SET,
        number: row.number,
        variantType,
        frontArt: 'https://example.org/front.png',
        rarity: 'Uncommon',
      })
    )
  }
  return { card: row, variants }
}

const price = (to: Card, source: PriceSource, market: number) =>
  CardPrice.create({
    cardId: to.id,
    source,
    variant: 'Standard',
    currency: PRICE_SOURCE_CURRENCY[source],
    market,
    fetchedAt: DateTime.now(),
  })

const reader = () =>
  User.create({
    fullName: 'Market reader',
    email: `market-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })

test.group('Prices on two markets', () => {
  test('a card answers with both, each in its own money', async ({ client, assert }) => {
    const { card: skeen } = await card(`Arvel ${Date.now()}`)
    await price(skeen, 'cardmarket', 0.53)
    await price(skeen, 'tcgplayer', 3.7)
    await CardPricePoint.create({
      cardId: skeen.id,
      source: 'tcgplayer',
      variant: 'Standard',
      day: DateTime.now(),
      market: 3.7,
    })

    const page = await client.get(`/api/v1/cards/${skeen.id}/prices`)
    page.assertStatus(200)
    type Market = { amount: number; prices: number[] }
    const { variants } = dataOf<{ variants: { markets: Record<PriceSource, Market> }[] }>(
      page.body()
    )
    assert.lengthOf(variants, 1)
    assert.equal(variants[0].markets.cardmarket.amount, 0.53)
    assert.equal(variants[0].markets.tcgplayer.amount, 3.7)
    // The history of one market never fills in the other's.
    assert.deepEqual(variants[0].markets.cardmarket.prices, [])
    assert.deepEqual(variants[0].markets.tcgplayer.prices, [3.7])
  })

  test('what is missing costs a total on each market, and says what it leaves out', async ({
    client,
    assert,
  }) => {
    const user = await reader()
    const { card: both } = await card(`Priced twice ${Date.now()}`)
    const { card: one } = await card(`Priced once ${Date.now()}`)
    await price(both, 'cardmarket', 0.5)
    await price(both, 'tcgplayer', 2)
    await price(one, 'tcgplayer', 1)
    const cards = [
      { name: both.name, quantity: 3 },
      { name: one.name, quantity: 2 },
    ]

    const coverage = await client.post('/api/v1/collection/coverage').json({ cards }).loginAs(user)
    assert.deepInclude(dataOf<object>(coverage.body()), {
      missingCost: { cardmarket: 1.5, tcgplayer: 8 },
      unpricedMissing: { cardmarket: 1, tcgplayer: 0 },
    })

    await client.post('/api/v1/wishlist/many').json({ cards }).loginAs(user)
    const wishes = await client.get('/api/v1/wishlist').loginAs(user)
    assert.deepInclude(dataOf<object>(wishes.body()), {
      missingCost: { cardmarket: 1.5, tcgplayer: 8 },
      unpriced: { cardmarket: 1, tcgplayer: 0 },
    })
  })

  test('two prices for a printing do not count its copies twice', async ({ client, assert }) => {
    const user = await reader()
    const { card: both, variants } = await card(`Owned ${Date.now()}`)
    const { variants: unpriced } = await card(`Owned unpriced ${Date.now()}`)
    await price(both, 'cardmarket', 0.5)
    await price(both, 'tcgplayer', 2)
    for (const [variant, quantity] of [
      [variants[0], 3],
      [unpriced[0], 1],
    ] as const) {
      await CollectionItem.create({ userId: user.id, cardVariantId: variant.id, quantity })
    }

    const summary = await client.get('/api/v1/collection/summary').loginAs(user)
    assert.deepInclude(dataOf<object>(summary.body()), {
      cards: 2,
      copies: 4,
      value: { cardmarket: 1.5, tcgplayer: 6 },
      unpriced: { cardmarket: 1, tcgplayer: 1 },
    })
  })

  test('a goal costs the cheapest way to meet it on each market', async ({ client, assert }) => {
    const user = await reader()
    const { card: both } = await card(`Goal ${Date.now()}`)
    await price(both, 'cardmarket', 0.5)
    await price(both, 'tcgplayer', 2)

    for (const counting of ['card', 'set', 'version', 'printing']) {
      const goal = await client
        .post('/api/v1/wishlist/goals')
        .json({ set: SET, copies: 3, counting })
        .loginAs(user)
      assert.deepInclude(
        dataOf<object>(goal.body()),
        {
          missingCost: { cardmarket: 1.5, tcgplayer: 6 },
          unpriced: { cardmarket: 0, tcgplayer: 0 },
        },
        counting
      )
    }
  })
})

test.group('Importing the files of Cardmarket', () => {
  const importing = async (files: CardmarketFiles) => {
    const trx = await db.transaction()
    try {
      const work = () => new CardmarketManager().import(files)
      const result = await transactionService.runWithTrx(trx, work)
      await trx.commit()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  function filesFor(names: string[], avg7: number): CardmarketFiles {
    return {
      publishedAt: DateTime.fromISO('2026-12-28T02:41:46+0100', { setZone: true }),
      products: names.map((name, index) => ({
        idProduct: 5_000_000 + index,
        name,
        idExpansion: EXPANSION,
      })),
      quotes: names.map((_, index) => ({
        'idProduct': 5_000_000 + index,
        avg7,
        'avg30': avg7,
        'trend': 0.02,
        'low': 0.01,
        'avg7-foil': avg7 * 2,
        'avg30-foil': avg7 * 2,
      })),
    }
  }

  test('quotes the week, keeps the day, and a second run only replaces', async ({ assert }) => {
    const names = Array.from({ length: 20 }, (_, index) => `Market card ${index} ${Date.now()}`)
    const cards: Card[] = []
    for (const name of names) {
      const created = await card(name, ['Standard', 'Standard Foil'])
      cards.push(created.card)
    }

    await CardPrice.query().where('source', 'cardmarket').delete()
    await importing(filesFor(names, 0.4))
    const result = await importing(filesFor(names, 0.5))
    assert.deepInclude(result, { publishedAt: '2026-12-28', imported: 40, cards: 20 })

    const prices = await CardPrice.query().where('cardId', cards[0].id).orderBy('variant')
    assert.deepEqual(
      prices.map(({ variant, market, trend, currency }) => ({ variant, market, trend, currency })),
      [
        { variant: 'Standard', market: 0.5, trend: 0.02, currency: 'EUR' },
        { variant: 'Standard Foil', market: 1, trend: null, currency: 'EUR' },
      ]
    )
    const days = await CardPricePoint.query().where('cardId', cards[0].id)
    assert.lengthOf(days, 2)
  })

  test('a file that suddenly matches little is refused, and the prices stay', async ({
    assert,
  }) => {
    const names = Array.from({ length: 40 }, (_, index) => `Shrunk card ${index} ${Date.now()}`)
    for (const name of names) await card(name)
    await CardPrice.query().where('source', 'cardmarket').delete()

    await importing(filesFor(names, 1))
    const strangers = names.map((name) => `Not ${name}`)
    await assert.rejects(() => importing(filesFor(strangers, 1)))
    const kept = await CardPrice.query().where('source', 'cardmarket').count('* as total')
    assert.equal(Number(kept[0].$extras.total), 40)
  })
})
