import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { DateTime } from 'luxon'
import CardPrice from '#models/card_price'
import CardPricePoint from '#models/card_price_point'
import transactionService from '#services/transaction_service'
import {
  DEFAULT_VARIANT,
  PRICE_SOURCE_CURRENCY,
  PRINTINGS,
  headlinePrice,
  type PriceVariant,
} from '#constants/prices'
import {
  JUDGE_GROUP,
  NAME_ALIASES,
  TIER_NUMBER_SUFFIXES,
  TIER_SUFFIXES,
  groupHandles,
  matchesByNumber,
  priceGroupCodes,
} from '#constants/price_sets'
import { cardKey } from '#constants/cards'

// tcgcsv is a public daily dump of TCGplayer's API: the one price feed reachable
// without an approved API key (Cardmarket takes no new applications).
const TCGCSV_ROOT = 'https://tcgcsv.com'
const TCGCSV = `${TCGCSV_ROOT}/tcgplayer`

/** tcgcsv's id for the Star Wars: Unlimited catalog. */
const SWU_CATEGORY = 79

type TcgGroup = { groupId: number; abbreviation: string | null; name: string }
type TcgProduct = {
  productId: number
  /** `Card - Subtitle (Finish)`. */
  name: string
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

const run = promisify(execFile)

// One 7z per past day. The live feed only serves today's build, so this is what
// lets the price history reach back before the import existed.
const ARCHIVE = `${TCGCSV_ROOT}/archive/tcgplayer`

export type PriceTarget = { set: string; groupId: number; groupCode: string }

/**
 * groupId -> productId -> card, built once per backfill from the live catalog:
 * archived days hold prices only, and product ids are stable over time.
 */
export type PriceIndex = Map<number, Map<number, PricedProduct>>

export type PricedProduct = PrintingKind & { cardId: number }

/** A product placed on a card, and whether it is that card's own printing. */
type PairedProduct = { cardId: number; anchor: boolean }

export type BackfillDayResult = {
  day: string
  points: number
  cards: number
  /** Already had readings for that day, so it was never downloaded. */
  skipped: boolean
}

export type PriceImportResult = {
  set: string
  /** One row per card per finish. */
  imported: number
  cards: number
  /**
   * Feed rows that are not a card of this set (sealed product, alternate printings).
   * Kept apart from `unmatched` so the number that needs action is not buried.
   */
  otherPrintings: number
  /** A normally numbered card of this set with no catalog row: the card import is stale. */
  unmatched: number
}

// tcgcsv answers 401 to undici's default `node` user agent.
const USER_AGENT = 'metanalysis/1.0 (Star Wars Unlimited meta analysis; price import)'

/**
 * Readings are stamped with the build time, not the fetch time: tcgcsv builds
 * around 20:00 UTC, so a 06:00 import carries the previous day's market.
 */
async function fetchPublishedAt(): Promise<DateTime> {
  const response = await fetch(`${TCGCSV_ROOT}/last-updated.txt`, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`tcgcsv returned HTTP ${response.status} for last-updated.txt`)

  const stamp = await response.text()
  const published = DateTime.fromISO(stamp.trim())
  if (!published.isValid) throw new Error('tcgcsv published an unreadable build timestamp')

  return published
}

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
 * Accepts `94/264` (expansions, early promos) and bare `10` (promo groups from
 * JTL on), nothing else. Base + token bundles (`19/264 // T02`) share one number
 * three ways, so they are refused here and paired by name instead.
 */
function collectorNumber(product: TcgProduct): { number: string; of: string } | null {
  const raw = product.extendedData?.find((field) => field.name === 'Number')?.value?.trim()
  if (!raw) return null

  // Padded to three, which is how `cards.number` is written.
  const numbered = /^(\d+)\/(\d+)$/.exec(raw)
  if (numbered) return { number: numbered[1].padStart(3, '0'), of: numbered[2] }

  const bare = /^(\d+)$/.exec(raw)
  return bare ? { number: bare[1].padStart(3, '0'), of: '' } : null
}

/**
 * Collector numbers by product id, for the set the group mostly counts against.
 * A group can carry strangers from another set (Twin Suns), some reusing a
 * number; they are dropped here and priced under their own group.
 */
function numbersInSet(products: TcgProduct[]): Map<number, string> {
  const all = products.flatMap((product) => {
    const collector = collectorNumber(product)
    return collector ? [{ productId: product.productId, ...collector }] : []
  })

  // Bare numbers only count when the whole group uses them: in an expansion they
  // are the hyperspace/showcase reprints, which outnumber the set itself.
  const numbered = all.filter((entry) => entry.of !== '')
  const parsed = numbered.length > 0 ? numbered : all

  const sizes = new Map<string, number>()
  for (const entry of parsed) sizes.set(entry.of, (sizes.get(entry.of) ?? 0) + 1)
  const [own] = [...sizes.entries()].sort((a, b) => b[1] - a[1])

  const numbers = new Map<number, string>()
  const seen = new Set<string>()
  for (const entry of parsed) {
    // A repeated number would reach the upsert as two rows on one key and fail the set.
    if (!own || entry.of !== own[0] || seen.has(entry.number)) continue
    seen.add(entry.number)
    numbers.set(entry.productId, entry.number)
  }

  return numbers
}

/**
 * TCGplayer packs finish, tier or collector number into trailing brackets
 * (`Mace Windu - Party Crasher (Top 8)`, `Black One (167)`); split apart so the
 * printings of one name do not all collide on the same key.
 */
type PrintingRef = {
  name: string
  foil: boolean
  tier: string
  /** Digits only, so `05`, `2-C` and `19/264` all reduce to what they count. */
  number: string
}

type PriceRow = {
  cardId: number
  source: 'tcgplayer'
  variant: PriceVariant
  currency: string
  externalId: string
  low: number | null
  mid: number | null
  high: number | null
  market: number | null
  fetchedAt: DateTime
}

type ProductRef = PrintingRef & {
  productId: number
  /**
   * `Daimyo's Palace // Credit`: from LOF on, each base is sold as three products,
   * one per token on its back, all of which are the one catalog base.
   */
  bundled: boolean
}

type CardRef = PrintingRef & {
  id: number
  padded: string
  /** The name without its subtitle, which is how TCGplayer writes bases. */
  shortName: string
  judge: boolean
}

/** swu-db's spelling corrected to TCGplayer's, where the two are known to differ. */
function alias(part: string): string {
  return NAME_ALIASES[part.trim().toLowerCase()] ?? part
}

/**
 * Most sets end `variant_type` with the tier after a programme TCGplayer does not
 * record (`PQ Champion`); Store Showdown suffixes the number instead (`2-C`).
 */
function cardTier(variantType: string, number: string): string {
  const label = variantType.trim().toLowerCase()
  for (const [suffix, tier] of Object.entries(TIER_SUFFIXES)) {
    if (label.endsWith(suffix)) return tier
  }

  const suffix = /-([^-]+)$/.exec(number)?.[1]?.toUpperCase()
  return (suffix && TIER_NUMBER_SUFFIXES[suffix]) || ''
}

function digits(raw: string | null | undefined): string {
  const found = /\d+/.exec(raw ?? '')
  return found ? String(Number(found[0])) : ''
}

function productRef(product: TcgProduct): ProductRef {
  // Every trailing bracket, not just the last: SEC writes `... (Serialized) (Gold)`,
  // and one bracket left `(Serialized)` stuck to the name.
  let bare = product.name
  const brackets: string[] = []
  for (;;) {
    const bracket = /\s*\(([^()]+)\)\s*$/.exec(bare)
    if (!bracket) break
    brackets.unshift(bracket[1].trim())
    bare = bare.slice(0, bracket.index)
  }
  const qualifier = brackets.join(' ')

  const foil = /\bfoil\b/i.test(qualifier)
  const tier = qualifier.replace(/\bfoil\b/i, '').trim()
  const numeric = /^\d+$/.test(tier)
  const [card, token] = bare.split('//')

  return {
    productId: product.productId,
    name: cardKey(card),
    bundled: token !== undefined,
    foil,
    // A numeric bracket only disambiguates two printings of one name: it repeats
    // the collector number.
    tier: numeric ? '' : tier,
    number: digits(numeric ? tier : product.extendedData?.find((f) => f.name === 'Number')?.value),
  }
}

/** Only printings listed in PRINTINGS attach to a card as alternates; other tiers stay out. */
function isPrinting(product: ProductRef): boolean {
  return printingOf(product.tier) !== undefined
}

/** Case-insensitive lookup into PRINTINGS, since the feed's casing varies. */
function printingOf(tier: string) {
  const match = Object.keys(PRINTINGS).find((key) => key.toLowerCase() === tier.toLowerCase())
  return match === undefined ? undefined : PRINTINGS[match]
}

/**
 * Finish is read from the product and the quote: through Twilight one product
 * quoted `Normal` and `Foil`; from JTL the foil is its own product.
 */
function printingVariant(printing: PrintingKind, finish: string): PriceVariant {
  const foil = printing.foil || finish === 'Foil'

  // The card's own printing is Standard whatever the shop calls it: SOR's
  // hyperspace promos have no plain twin, and labelling them `Hyperspace` left
  // them looking unpriced.
  if (printing.anchor) return foil ? 'Standard Foil' : DEFAULT_VARIANT

  const named = printingOf(printing.printing)
  if (!named) return DEFAULT_VARIANT

  // Showcase is always foil, so it has no separate foil name.
  return (named.foils && foil ? (named.foil ?? named.plain) : named.plain) as PriceVariant
}

export type PrintingKind = { printing: string; foils: boolean; foil: boolean; anchor: boolean }

const printingKind = (ref: PrintingRef, anchor: boolean): PrintingKind => {
  const printing = printingOf(ref.tier)
  return {
    printing: ref.tier,
    foils: printing?.foils ?? true,
    foil: ref.foil,
    anchor,
  }
}

/**
 * Pairs on collector number, then tier, then bare name (the name must agree in
 * each). A pair is made only when exactly one product and one card share a key:
 * an ambiguous key leaves both unpriced rather than wrongly priced.
 */
function pairPrintings(
  products: ProductRef[],
  cards: CardRef[],
  contested: Set<string>
): Map<number, number> {
  const paired = new Map<number, number>()
  const takenCard = new Set<number>()

  const keys: ((name: string, ref: PrintingRef) => string | null)[] = [
    (name, ref) => (ref.number ? `${name}#${ref.number}` : null),
    (name, ref) => `${name}@${ref.tier}`,
    (name) => (contested.has(name) ? null : name),
  ]

  // The subtitle first, then without it: TCGplayer drops the planet from a
  // base, writing `Massassi Temple` for our `Massassi Temple - Yavin 4`.
  const names: ((card: CardRef) => string)[] = [(card) => card.name, (card) => card.shortName]

  for (const key of keys) {
    for (const nameOf of names) {
      const byKey = new Map<string, ProductRef[]>()
      for (const product of products) {
        if (paired.has(product.productId)) continue
        const handle = key(product.name, product)
        if (handle !== null) byKey.set(handle, [...(byKey.get(handle) ?? []), product])
      }

      const claimants = new Map<string, CardRef[]>()
      for (const card of cards) {
        if (takenCard.has(card.id)) continue
        const handle = key(nameOf(card), card)
        if (handle !== null) claimants.set(handle, [...(claimants.get(handle) ?? []), card])
      }

      for (const [handle, cardsHere] of claimants) {
        const productsHere = byKey.get(handle)
        if (cardsHere.length !== 1 || productsHere === undefined) continue

        // A base's token bundles all point at the one card; the cheapest wins later.
        if (productsHere.length > 1 && productsHere.every((product) => product.bundled)) {
          for (const product of productsHere) paired.set(product.productId, cardsHere[0].id)
          takenCard.add(cardsHere[0].id)
          continue
        }

        // The plain product anchors the card and the foil waits for the printings
        // pass; as rivals, `X` and `X (Foil)` cancel out and leave the set unpriced.
        const plain = productsHere.filter((product) => !product.foil)
        const chosen = productsHere.length === 1 ? productsHere[0] : plain.length === 1 && plain[0]
        if (!chosen) continue

        paired.set(chosen.productId, cardsHere[0].id)
        takenCard.add(cardsHere[0].id)
      }
    }
  }

  return paired
}

const isFinish = (name: string): boolean => name === 'Normal' || name === 'Foil'

/**
 * The archive is PPMd, which no JavaScript 7z decoder handles, so it is shelled
 * out. The binary is `7z` (Alpine p7zip, used in production) or `7zz` (Arch,
 * Debian 7zip) depending on the distribution; all take the same arguments.
 */
async function sevenZip(): Promise<string> {
  for (const candidate of ['7z', '7zz', '7za', '7zr']) {
    try {
      await run(candidate, ['i'])
      return candidate
    } catch (error) {
      // Present but unhappy about the probe argument still means present.
      if ((error as { code?: string }).code !== 'ENOENT') return candidate
    }
  }

  throw new Error('No 7z binary on PATH: install p7zip (Alpine, Debian) or 7zip (Arch)')
}

async function readArchivedDay(day: string, groupIds: number[]): Promise<Map<number, TcgPrice[]>> {
  const binary = await sevenZip()
  const workspace = await mkdtemp(join(tmpdir(), 'swu-prices-'))

  try {
    const url = `${ARCHIVE}/prices-${day}.ppmd.7z`
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(120_000),
    })
    if (!response.ok) throw new Error(`tcgcsv returned HTTP ${response.status} for ${url}`)

    const archive = join(workspace, 'day.7z')
    await writeFile(archive, Buffer.from(await response.arrayBuffer()))

    // A day holds every game TCGplayer sells; unpack only this one.
    await run(binary, ['x', '-y', `-o${workspace}`, archive, `${day}/${SWU_CATEGORY}/*`])

    const root = join(workspace, day, String(SWU_CATEGORY))
    const present = new Set(await readdir(root).catch(() => []))

    const byGroup = new Map<number, TcgPrice[]>()
    for (const groupId of groupIds) {
      if (!present.has(String(groupId))) continue
      const raw = await readFile(join(root, String(groupId), 'prices'), 'utf8')
      byGroup.set(groupId, (JSON.parse(raw) as { results?: TcgPrice[] }).results ?? [])
    }

    return byGroup
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
}

export default class PriceManager {
  /**
   * Driven from our sets, not TCGplayer's groups: promo codes differ on each side
   * (`SOROP` vs `SOR-WPP`), so the pairing is the table in #constants/price_sets.
   */
  async targets(sets?: string[]): Promise<PriceTarget[]> {
    const groups = await fetchJson<TcgGroup>(`${TCGCSV}/${SWU_CATEGORY}/groups`)
    const groupIds = new Map(
      groups.flatMap((group) => groupHandles(group).map((handle) => [handle, group.groupId]))
    )

    const wanted = sets?.map((set) => set.toUpperCase()).filter(Boolean)
    const known = [...(await this.knownSets())].sort()

    return known.flatMap((set) => {
      if (wanted?.length && !wanted.includes(set)) return []

      // A set with no certain group stays unpriced rather than guessed at; one
      // mapped to several groups is imported once against each.
      return priceGroupCodes(set).flatMap((code) => {
        const groupId = groupIds.get(code)
        return groupId === undefined ? [] : [{ set, groupId, groupCode: code }]
      })
    })
  }

  /** Exposed so the job asks once and stamps every set with the same build. */
  async publishedAt(): Promise<DateTime> {
    return fetchPublishedAt()
  }

  async importSet(target: PriceTarget, publishedAt: DateTime): Promise<PriceImportResult> {
    const [products, prices] = await Promise.all([
      fetchJson<TcgProduct>(`${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/products`),
      fetchJson<TcgPrice>(`${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/prices`),
    ])

    const cardOf = await this.pairGroup(target, products)
    const refOf = new Map(products.map((product) => [product.productId, productRef(product)]))
    const numberedHere = matchesByNumber(target.groupCode)
      ? new Set(numbersInSet(products).keys())
      : new Set<number>()

    // The build's own timestamp, not now(): see fetchPublishedAt.
    const fetchedAt = publishedAt
    const currency = PRICE_SOURCE_CURRENCY.tcgplayer

    const bySlot = new Map<string, PriceRow>()
    let otherPrintings = 0
    let unmatched = 0
    for (const price of prices) {
      const placed = cardOf.get(price.productId)
      const ref = refOf.get(price.productId)
      if (placed === undefined || ref === undefined || !isFinish(price.subTypeName)) {
        // Only a product numbered against this set means a missing catalog card;
        // reprints, sealed boxes and sibling sets' cards would alarm on every run.
        if (numberedHere.has(price.productId) && isFinish(price.subTypeName)) unmatched += 1
        else otherPrintings += 1
        continue
      }

      const cardId = placed.cardId
      const variant = printingVariant(printingKind(ref, placed.anchor), price.subTypeName)
      const row = {
        cardId,
        source: 'tcgplayer' as const,
        variant,
        currency,
        externalId: String(price.productId),
        low: price.lowPrice,
        mid: price.midPrice,
        high: price.highPrice,
        market: price.marketPrice,
        fetchedAt,
      }

      // Several products can reach one card (a base with three tokens) and would
      // collide in the upsert. The cheapest wins: it is what one copy costs.
      const slot = `${cardId}|${variant}`
      const held = bySlot.get(slot)
      if (held) {
        otherPrintings += 1
        if ((headlinePrice(row) ?? Infinity) >= (headlinePrice(held) ?? Infinity)) continue
      }
      bySlot.set(slot, row)
    }

    const rows = [...bySlot.values()]
    const priced = new Set(rows.map((row) => row.cardId))

    if (rows.length > 0) {
      const trx = transactionService.getTransaction()
      await CardPrice.updateOrCreateMany(['cardId', 'source', 'variant'], rows, { client: trx })

      // Daily history for the price chart: only the two figures it plots, since
      // this table grows by every priced printing every day.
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

    return {
      set: target.set,
      imported: rows.length,
      cards: priced.size,
      otherPrintings,
      unmatched,
    }
  }

  async buildIndex(targets: PriceTarget[]): Promise<PriceIndex> {
    const index: PriceIndex = new Map()

    for (const target of targets) {
      const products = await fetchJson<TcgProduct>(
        `${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/products`
      )
      // Merged, not replaced: several of our sets can share one group.
      const forGroup = index.get(target.groupId) ?? new Map<number, PricedProduct>()
      const refs = new Map(products.map((p) => [p.productId, productRef(p)]))
      for (const [productId, placed] of await this.pairGroup(target, products)) {
        forGroup.set(productId, {
          cardId: placed.cardId,
          ...printingKind(refs.get(productId)!, placed.anchor),
        })
      }
      index.set(target.groupId, forGroup)
    }

    return index
  }

  /** The days already covered, so a backfill re-run does not re-download them. */
  async recordedDays(): Promise<Set<string>> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select distinct to_char(day, 'YYYY-MM-DD') as day from card_price_points`
    )

    return new Set((result.rows as { day: string }[]).map((row) => row.day))
  }

  /**
   * Writes the history only, never `card_prices`: that holds today's price, and a
   * backfill would leave it at whichever day the loop ended on.
   */
  async importArchivedDay(day: string, index: PriceIndex): Promise<BackfillDayResult> {
    const byGroup = await readArchivedDay(day, [...index.keys()])
    const stamp = DateTime.fromISO(day)

    // Cheapest product wins per card, printing and day, as in importSet: a base's
    // three token bundles would otherwise collide on the history key.
    const bySlot = new Map<
      string,
      { market: number | null; low: number | null; cardId: number; variant: PriceVariant }
    >()
    for (const [groupId, prices] of byGroup) {
      const cardIds = index.get(groupId)
      if (!cardIds) continue

      for (const price of prices) {
        const product = cardIds.get(price.productId)
        if (!product || !isFinish(price.subTypeName)) continue

        const variant = printingVariant(product, price.subTypeName)
        const point = {
          cardId: product.cardId,
          variant,
          low: price.lowPrice,
          market: price.marketPrice,
        }

        const slot = `${product.cardId}|${variant}`
        const held = bySlot.get(slot)
        const value = (row: { market: number | null; low: number | null }) =>
          row.market ?? row.low ?? Infinity
        if (held && value(held) <= value(point)) continue
        bySlot.set(slot, point)
      }
    }

    const rows = [...bySlot.values()].map((point) => ({
      cardId: point.cardId,
      source: 'tcgplayer' as const,
      variant: point.variant,
      day: stamp,
      low: point.low,
      market: point.market,
    }))
    const priced = new Set(rows.map((row) => row.cardId))

    if (rows.length > 0) {
      const trx = transactionService.getTransaction()
      await CardPricePoint.updateOrCreateMany(['cardId', 'source', 'variant', 'day'], rows, {
        client: trx,
      })
    }

    return { day, points: rows.length, cards: priced.size, skipped: false }
  }

  private async knownSets(): Promise<Set<string>> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(`select distinct set from cards`)

    return new Set((result.rows as { set: string }[]).map((row) => row.set.toUpperCase()))
  }

  /**
   * Collector numbers first, only where the group's numbering is trusted; what
   * that leaves unpaired falls through to tier and name, so cards TCGplayer
   * numbers differently from swu-db still get a price.
   */
  private async pairGroup(
    target: PriceTarget,
    products: TcgProduct[]
  ): Promise<Map<number, PairedProduct>> {
    const refs = products.map(productRef)
    const cards = await this.cardRefs(target.set, target.groupCode)
    const contested = await this.contestedNames(target)
    const paired = new Map<number, PairedProduct>()
    const taken = new Set<number>()
    const anchor = (productId: number, cardId: number) =>
      paired.set(productId, { cardId, anchor: true })

    if (matchesByNumber(target.groupCode)) {
      const byPadded = new Map<string, number>()
      for (const card of cards) if (!byPadded.has(card.padded)) byPadded.set(card.padded, card.id)

      for (const [productId, number] of numbersInSet(products)) {
        const cardId = byPadded.get(number)
        if (cardId === undefined || taken.has(cardId)) continue
        anchor(productId, cardId)
        taken.add(cardId)
      }
    }

    for (const [productId, cardId] of pairPrintings(
      refs.filter((ref) => !paired.has(ref.productId)),
      cards.filter((card) => !taken.has(card.id)),
      contested
    )) {
      anchor(productId, cardId)
    }

    // Hyperspace and (since JTL) foil printings are separate products with their
    // own numbers, so they attach by the anchored product's name; this needs the
    // anchors, hence last. A name anchored to two different cards attaches nothing.
    const anchored = new Map<string, number | null>()
    for (const ref of refs) {
      const cardId = paired.get(ref.productId)?.cardId
      if (cardId === undefined) continue
      const clash = anchored.has(ref.name) && anchored.get(ref.name) !== cardId
      anchored.set(ref.name, clash ? null : cardId)
    }

    for (const ref of refs) {
      if (paired.has(ref.productId) || !isPrinting(ref) || contested.has(ref.name)) continue
      const cardId = anchored.get(ref.name)
      if (cardId) paired.set(ref.productId, { cardId, anchor: false })
    }

    return paired
  }

  /**
   * Names another of our sets also uses in this group, so the name alone cannot
   * settle them and number or tier must agree; otherwise one product priced both
   * an event card and a three-figure showcase promo of the same name.
   */
  private async contestedNames(target: PriceTarget): Promise<Set<string>> {
    const rivals = [...(await this.knownSets())].filter(
      (set) => set !== target.set && priceGroupCodes(set).includes(target.groupCode)
    )
    if (rivals.length === 0) return new Set()

    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select distinct name, coalesce(subtitle, '') as subtitle
       from cards c where set = any(:rivals)`,
      { rivals }
    )

    const names = new Set<string>()
    for (const row of result.rows as { name: string; subtitle: string }[]) {
      const name = alias(row.name)
      const subtitle = alias(row.subtitle)
      names.add(cardKey(subtitle ? `${name} ${subtitle}` : name))
      names.add(cardKey(name))
    }
    return names
  }

  /**
   * Where a set spans several groups, judge promos pair only with the judge
   * group: `Takedown` is number 1 in both Store Showdown and its judge sheet.
   */
  private async cardRefs(set: string, groupCode: string): Promise<CardRef[]> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select id, number, name, coalesce(subtitle, '') as subtitle,
              coalesce(variant_type, '') as variant_type
       from cards c where set = :set`,
      { set }
    )

    const gated = priceGroupCodes(set).length > 1
    const rows = result.rows as {
      id: number
      number: string
      name: string
      subtitle: string
      variant_type: string
    }[]

    return rows.flatMap((row) => {
      const variant = row.variant_type
      const judge = /\bjudge\b/i.test(variant)
      if (gated && judge !== (groupCode === JUDGE_GROUP)) return []

      const name = alias(row.name)
      const subtitle = alias(row.subtitle)
      return [
        {
          id: row.id,
          name: cardKey(subtitle ? `${name} ${subtitle}` : name),
          shortName: cardKey(name),
          foil: /foil/i.test(variant),
          tier: cardTier(variant, row.number),
          number: digits(row.number),
          padded: row.number.padStart(3, '0'),
          judge,
        },
      ]
    })
  }
}
