import { DateTime } from 'luxon'
import CardPrice from '#models/card_price'
import CardPricePoint from '#models/card_price_point'
import transactionService from '#services/transaction_service'
import { PRICE_SOURCE_CURRENCY, PRICE_VARIANTS, type PriceVariant } from '#constants/prices'

/**
 * tcgcsv republishes TCGplayer's own API as a public, unauthenticated daily
 * dump. TCGplayer's API itself needs an approved key that is not granted for a
 * project like this, and Cardmarket stopped taking applications entirely, so
 * this is the one price feed the app can actually reach.
 */
const TCGCSV = 'https://tcgcsv.com/tcgplayer'

/** tcgcsv's id for the Star Wars: Unlimited catalog. */
const SWU_CATEGORY = 79

type TcgGroup = { groupId: number; abbreviation: string | null; name: string }
type TcgProduct = {
  productId: number
  extendedData?: { name: string; value: string }[]
}
type TcgPrice = {
  productId: number
  subTypeName: string
  lowPrice: number | null
  midPrice: number | null
  highPrice: number | null
  marketPrice: number | null
}

/** One set of the catalog, paired with the tcgcsv group that prices it. */
export type PriceTarget = { set: string; groupId: number }

export type PriceImportResult = {
  set: string
  imported: number
  /** Printings the feed priced that the catalog has no row for. */
  unmatched: number
}

/**
 * tcgcsv answers 401 to Node's default agent string - undici sends a bare
 * `node`, and the host rejects it. Any descriptive value is accepted, and
 * naming the app is the polite half of the deal for a free feed.
 */
const USER_AGENT = 'metanalysis/1.0 (Star Wars Unlimited meta analysis; price import)'

async function fetchJson<T>(url: string): Promise<T[]> {
  const response = await fetch(url, {
    headers: { 'accept': 'application/json', 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`tcgcsv returned HTTP ${response.status} for ${url}`)

  const payload = (await response.json()) as { results?: T[] }
  return payload.results ?? []
}

/**
 * Splits `94/264` into the collector number and the set size it counts against.
 *
 * Only the plain `<n>/<total>` form is accepted. TCGplayer also sells bases
 * bundled with a token, written `19/264 // T02`, and three such bundles share
 * one collector number - so a looser parse makes the join ambiguous and prices
 * a card off whichever bundle happened to sort first.
 */
function collectorNumber(product: TcgProduct): { number: string; of: string } | null {
  const raw = product.extendedData?.find((field) => field.name === 'Number')?.value?.trim()
  const match = raw ? /^(\d+)\/(\d+)$/.exec(raw) : null
  // Padded to three, which is how `cards.number` is written.
  return match ? { number: match[1].padStart(3, '0'), of: match[2] } : null
}

/**
 * The collector number of each product, keyed by product id, for one set only.
 *
 * A tcgcsv group is not always one set: Twin Suns carries six products
 * numbered against a 64-card set alongside the 84 that are its own, and two of
 * those reuse a number the set already has. Keeping only the size the group
 * mostly counts against drops the strangers, which is right - they are priced
 * under their own group too.
 */
function numbersInSet(products: TcgProduct[]): Map<number, string> {
  const parsed = products.flatMap((product) => {
    const collector = collectorNumber(product)
    return collector ? [{ productId: product.productId, ...collector }] : []
  })

  const sizes = new Map<string, number>()
  for (const entry of parsed) sizes.set(entry.of, (sizes.get(entry.of) ?? 0) + 1)
  const [own] = [...sizes.entries()].sort((a, b) => b[1] - a[1])

  const numbers = new Map<number, string>()
  const seen = new Set<string>()
  for (const entry of parsed) {
    // Belt and braces: a repeat inside one set would otherwise reach the
    // upsert as two rows on one key and fail the whole set's transaction.
    if (!own || entry.of !== own[0] || seen.has(entry.number)) continue
    seen.add(entry.number)
    numbers.set(entry.productId, entry.number)
  }

  return numbers
}

const isVariant = (name: string): name is PriceVariant =>
  (PRICE_VARIANTS as readonly string[]).includes(name)

export default class PriceManager {
  /**
   * The sets worth asking for prices on: the ones the catalog actually holds.
   *
   * Matched on tcgcsv's group abbreviation, which is the same code `cards.set`
   * holds, so a new set needs no mapping table - importing its cards is enough
   * to make its prices reachable.
   */
  async targets(sets?: string[]): Promise<PriceTarget[]> {
    const groups = await fetchJson<TcgGroup>(`${TCGCSV}/${SWU_CATEGORY}/groups`)
    const wanted = sets?.map((set) => set.toUpperCase()).filter(Boolean)
    const known = await this.knownSets()

    return groups.flatMap((group) => {
      const set = group.abbreviation?.toUpperCase()
      if (!set || !known.has(set)) return []
      if (wanted?.length && !wanted.includes(set)) return []
      return [{ set, groupId: group.groupId }]
    })
  }

  async importSet(target: PriceTarget): Promise<PriceImportResult> {
    const [products, prices] = await Promise.all([
      fetchJson<TcgProduct>(`${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/products`),
      fetchJson<TcgPrice>(`${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/prices`),
    ])

    const numberOf = numbersInSet(products)
    const cardIds = await this.cardIdsBySet(target.set)
    const fetchedAt = DateTime.now()
    const currency = PRICE_SOURCE_CURRENCY.tcgplayer

    const rows = []
    let unmatched = 0
    for (const price of prices) {
      const number = numberOf.get(price.productId)
      const cardId = number ? cardIds.get(number) : undefined
      if (!cardId || !isVariant(price.subTypeName)) {
        unmatched += 1
        continue
      }

      rows.push({
        cardId,
        source: 'tcgplayer' as const,
        variant: price.subTypeName,
        currency,
        externalId: String(price.productId),
        low: price.lowPrice,
        mid: price.midPrice,
        high: price.highPrice,
        market: price.marketPrice,
        fetchedAt,
      })
    }

    if (rows.length > 0) {
      const trx = transactionService.getTransaction()
      await CardPrice.updateOrCreateMany(['cardId', 'source', 'variant'], rows, { client: trx })

      /*
       * The same readings, kept by day, so a price can be plotted.
       *
       * Only the two figures a chart is drawn from: the whole row would be a
       * copy of the table above for no reader's benefit, and this one grows by
       * every priced printing every day.
       */
      const day = fetchedAt.startOf('day')
      await CardPricePoint.updateOrCreateMany(
        ['cardId', 'source', 'variant', 'day'],
        rows.map((row) => ({
          cardId: row.cardId,
          source: row.source,
          variant: row.variant,
          day,
          low: row.low,
          market: row.market,
        })),
        { client: trx }
      )
    }

    return { set: target.set, imported: rows.length, unmatched }
  }

  private async knownSets(): Promise<Set<string>> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(`select distinct set from cards`)

    return new Set((result.rows as { set: string }[]).map((row) => row.set.toUpperCase()))
  }

  private async cardIdsBySet(set: string): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select id, lpad(number, 3, '0') as number from cards where set = :set`,
      { set }
    )

    return new Map(
      (result.rows as { id: number; number: string }[]).map((row) => [row.number, row.id])
    )
  }
}
