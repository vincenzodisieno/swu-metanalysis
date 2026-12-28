import { DateTime } from 'luxon'
import transactionService from '#services/transaction_service'
import { PRICE_SOURCE_CURRENCY } from '#constants/prices'
import {
  costOf,
  pairCardmarket,
  type CardmarketPrice,
  type CardmarketProduct,
  type CardmarketQuote,
  type CatalogCard,
} from '#managers/cardmarket_pairing'

export type CardmarketFiles = {
  products: CardmarketProduct[]
  quotes: CardmarketQuote[]
  /** When Cardmarket built the guide, which is the day its prices belong to. */
  publishedAt: DateTime
}

export type CardmarketImportResult = {
  publishedAt: string
  imported: number
  cards: number
  /** Cards of a set Cardmarket sells that none of its products answers for. */
  unmatched: number
  /** Which of its expansions was read as which of our sets. */
  expansions: Record<string, string>
}

/**
 * The prices of Cardmarket, from the two files it publishes for everybody.
 *
 * Its API takes no new applications, but since June 2024 the price guide and the list of
 * products are files anybody may download, rebuilt once a night. They hold today and no past
 * day, so the history starts at the first import and cannot be filled in backwards.
 */
export default class CardmarketManager {
  /** Apart from the import, so that no transaction waits for a download. */
  async download(): Promise<CardmarketFiles> {
    const [catalogue, guide] = await Promise.all([
      fetchFile<{ products: CardmarketProduct[] }>(PRODUCTS_FILE),
      fetchFile<{ createdAt: string; priceGuides: CardmarketQuote[] }>(PRICE_GUIDE_FILE),
    ])

    const publishedAt = DateTime.fromISO(guide.createdAt, { setZone: true })
    if (!publishedAt.isValid) throw new Error('Cardmarket published an unreadable date')
    return { products: catalogue.products, quotes: guide.priceGuides, publishedAt }
  }

  async import({
    products,
    quotes,
    publishedAt,
  }: CardmarketFiles): Promise<CardmarketImportResult> {
    const { prices, expansions, unmatched } = pairCardmarket(products, quotes, await this.cards())
    await this.refuseIfPoor(prices.length)
    await this.savePrices(prices, publishedAt)
    await this.saveDay(prices, publishedAt)

    return {
      publishedAt: publishedAt.toISODate()!,
      imported: prices.length,
      cards: new Set(prices.map((price) => price.cardId)).size,
      unmatched,
      expansions: Object.fromEntries(expansions.map(({ set, ids }) => [set, ids.join(', ')])),
    }
  }

  private async cards(): Promise<CatalogCard[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select c.id, c.set, c.name, c.subtitle, c.type, c.variant_type as "variantType",
              array_agg(v.variant_type) as printings
       from cards c
       join card_variants v on v.card_id = c.id
       group by c.id`
    )
    return result.rows as CatalogCard[]
  }

  /**
   * The pairing leans on names and on the order products were entered, so a file that changes
   * shape would not fail: it would quietly match little. Yesterday's prices are worth more.
   */
  private async refuseIfPoor(found: number) {
    const result = await transactionService
      .getTransaction()
      .rawQuery(`select count(*)::int as known from card_prices where source = 'cardmarket'`)
    const { known } = result.rows[0] as { known: number }
    if (found === 0 || found < known * FEWEST_KEPT) {
      throw new Error(`Only ${found} of Cardmarket's prices found a card, ${known} are known`)
    }
  }

  /** Written whole: a printing the guide no longer quotes would keep its last price for ever. */
  private async savePrices(prices: CardmarketPrice[], publishedAt: DateTime) {
    const trx = transactionService.getTransaction()
    await trx.rawQuery(`delete from card_prices where source = 'cardmarket'`)
    await trx.rawQuery(
      `insert into card_prices
         (card_id, source, variant, currency, external_id, low, mid, market,
          trend, avg1, avg7, avg30, fetched_at, created_at, updated_at)
       select card_id, 'cardmarket', variant, :currency, external_id, low, mid, market,
              trend, avg1, avg7, avg30, :publishedAt, now(), now()
       from jsonb_to_recordset(:rows::jsonb) as price(
         card_id int, variant text, external_id text, low float8, mid float8, market float8,
         trend float8, avg1 float8, avg7 float8, avg30 float8)`,
      {
        currency: PRICE_SOURCE_CURRENCY.cardmarket,
        publishedAt: publishedAt.toISO()!,
        rows: JSON.stringify(prices.map(rowOf)),
      }
    )
  }

  private async saveDay(prices: CardmarketPrice[], publishedAt: DateTime) {
    await transactionService.getTransaction().rawQuery(
      `insert into card_price_points
         (card_id, source, variant, day, low, market, created_at, updated_at)
       select card_id, 'cardmarket', variant, cast(:day as date), low, market, now(), now()
       from jsonb_to_recordset(:rows::jsonb) as price(
         card_id int, variant text, low float8, market float8)
       on conflict (card_id, source, variant, day)
       do update set low = excluded.low, market = excluded.market, updated_at = now()`,
      { day: publishedAt.toISODate()!, rows: JSON.stringify(prices.map(rowOf)) }
    )
  }
}

function rowOf({ cardId, variant, productId, figures }: CardmarketPrice) {
  return {
    card_id: cardId,
    variant,
    external_id: String(productId),
    low: figures.low,
    mid: figures.average,
    market: costOf(figures),
    trend: figures.trend,
    avg1: figures.avg1,
    avg7: figures.avg7,
    avg30: figures.avg30,
  }
}

async function fetchFile<T>(path: string): Promise<T> {
  const response = await fetch(`${DOWNLOADS}/${path}`, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`Cardmarket returned HTTP ${response.status} for ${path}`)
  return (await response.json()) as T
}

const DOWNLOADS = 'https://downloads.s3.cardmarket.com/productCatalog'

/** 21 is Star Wars: Unlimited among the games Cardmarket sells. */
const PRODUCTS_FILE = 'productList/products_singles_21.json'
const PRICE_GUIDE_FILE = 'priceGuide/price_guide_21.json'

/** Under this share of the prices already known, it is the file that changed and not the market. */
const FEWEST_KEPT = 0.7
