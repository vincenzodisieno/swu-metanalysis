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

/**
 * tcgcsv republishes TCGplayer's own API as a public, unauthenticated daily
 * dump. TCGplayer's API itself needs an approved key that is not granted for a
 * project like this, and Cardmarket stopped taking applications entirely, so
 * this is the one price feed the app can actually reach.
 */
const TCGCSV_ROOT = 'https://tcgcsv.com'
const TCGCSV = `${TCGCSV_ROOT}/tcgplayer`

/** tcgcsv's id for the Star Wars: Unlimited catalog. */
const SWU_CATEGORY = 79

type TcgGroup = { groupId: number; abbreviation: string | null; name: string }
type TcgProduct = {
  productId: number
  /** The printing's full name, `Card - Subtitle (Finish)`. */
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

/**
 * Past days, one 7z per day, same JSON inside as the live endpoints.
 *
 * The live feed only ever serves today's build, so without this the price
 * history could only ever start on the day the feature shipped and grow by one
 * point a day. The archive reaches back past the game's release.
 */
const ARCHIVE = `${TCGCSV_ROOT}/archive/tcgplayer`

/** One set of the catalog, paired with the tcgcsv group that prices it. */
export type PriceTarget = { set: string; groupId: number; groupCode: string }

/**
 * Which card each priced product is, worked out once for a whole backfill.
 *
 * The archive holds prices and nothing else, so the meaning of a product id has
 * to come from the live catalog. Ids are stable over time, which is what makes
 * reading an old day through today's product list correct; a card printed since
 * simply does not appear in the older files.
 */
export type PriceIndex = Map<number, Map<number, PricedProduct>>

/** A product the archive can be read through: which card, and which printing. */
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
  /** Price rows written: one per card per finish, so a set with foils has two. */
  imported: number
  /** Distinct cards that got at least one price. Compare against the set size. */
  cards: number
  /**
   * Feed rows that are not a single card of this set at all - sealed product,
   * and the alternate printings (hyperspace, showcase, promo) that carry their
   * own collector numbers.
   *
   * Routinely about half a set's listing and never worth acting on, which is
   * why it is kept apart from `unmatched`: lumped together, the one number that
   * does mean something was invisible inside the one that never does.
   */
  otherPrintings: number
  /**
   * A card of this set, numbered normally, that the catalog has no row for.
   *
   * The only figure here that asks for action: it means the card import has
   * not run since the set changed.
   */
  unmatched: number
}

/**
 * tcgcsv answers 401 to Node's default agent string - undici sends a bare
 * `node`, and the host rejects it. Any descriptive value is accepted, and
 * naming the app is the polite half of the deal for a free feed.
 */
const USER_AGENT = 'metanalysis/1.0 (Star Wars Unlimited meta analysis; price import)'

/**
 * When the dump being served was built.
 *
 * The reading has to be stamped with the day the market was measured, not the
 * day we happened to fetch it. tcgcsv publishes once a day at around 20:00 UTC,
 * so an import at 06:00 always carries the *previous* day's numbers - stamped
 * with today's date they would sit one day to the right of the truth, and a
 * chart of them would be wrong by a day forever.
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
 * The collector number, and the set size it counts against where one is given.
 *
 * Two forms are accepted and no others. `94/264` is what the expansions and the
 * earlier promo sets use; a bare `10` is what the promo groups from Jump to
 * Lightspeed onwards switched to, and rejecting those left five whole sets
 * unpriced with nothing on screen to say why.
 *
 * Anything else is refused on purpose. TCGplayer sells bases bundled with a
 * token, written `19/264 // T02`, and three such bundles share one collector
 * number - a looser parse makes the join ambiguous and prices a card off
 * whichever bundle happened to sort first. Those are paired by name instead,
 * where all three can point at the one base: see ProductRef.bundled.
 */
function collectorNumber(product: TcgProduct): { number: string; of: string } | null {
  const raw = product.extendedData?.find((field) => field.name === 'Number')?.value?.trim()
  if (!raw) return null

  // Padded to three, which is how `cards.number` is written.
  const numbered = /^(\d+)\/(\d+)$/.exec(raw)
  if (numbered) return { number: numbered[1].padStart(3, '0'), of: numbered[2] }

  // No denominator to group by, so they all share one bucket - which is right:
  // a group that numbers this way numbers every card in it this way.
  const bare = /^(\d+)$/.exec(raw)
  return bare ? { number: bare[1].padStart(3, '0'), of: '' } : null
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
  const all = products.flatMap((product) => {
    const collector = collectorNumber(product)
    return collector ? [{ productId: product.productId, ...collector }] : []
  })

  /*
   * The bare form is a fallback for whole groups, never a second citizen
   * alongside `n/total` inside one.
   *
   * In an expansion the numbered cards are the set and the bare ones are its
   * hyperspace and showcase reprints, which outnumber them - so treating both
   * as equals handed the set to the reprints and left two thirds of the cards
   * unpriced. Where a group numbers its cards `10` it does so for all of them,
   * and there is nothing to choose between.
   */
  const numbered = all.filter((entry) => entry.of !== '')
  const parsed = numbered.length > 0 ? numbered : all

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

/**
 * A printing reduced to the four things either side can be recognised by.
 *
 * TCGplayer writes one product name and hangs everything else off the end of
 * it in brackets: `Mace Windu - Party Crasher (Top 8)`, `Armor of Fortune
 * (Foil)`, `Black One - Straight At Them (167)`. The bracket is a finish, a
 * printing tier, or a collector number depending on what is in it, and taking
 * it apart is what makes a promo group matchable - left whole, four tiers of
 * one card are four spellings of the same string; thrown away, they are one
 * key with four claimants.
 */
type PrintingRef = {
  /** Normalised the way the catalog is: see cardKey. */
  name: string
  foil: boolean
  tier: string
  /** Digits only, so `05`, `2-C` and `19/264` all reduce to what they count. */
  number: string
}

/** One row of `card_prices` as it is built, before it is written. */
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
   * Sold as a base plus a token, `Daimyo's Palace // Credit`.
   *
   * From Legends of the Force on, every base is printed back-to-back with one
   * of three tokens and TCGplayer sells the three as three products, while the
   * catalog knows one base. They are the same card to a deck builder, so they
   * are allowed to share it - see pairPrintings.
   */
  bundled: boolean
}

type CardRef = PrintingRef & {
  id: number
  /** The catalog's number, padded, for the collector-number pass. */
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
 * The printing tier a catalog row is, from wherever its set records it.
 *
 * Most write it at the end of `variant_type` behind the programme that awarded
 * it - `PQ Champion`, `Store Showdown Top 4`, and the programme is not
 * something TCGplayer records, so only the tail is read. Store Showdown instead
 * hangs it off the collector number as `2-C`.
 */
function cardTier(variantType: string, number: string): string {
  const label = variantType.trim().toLowerCase()
  for (const [suffix, tier] of Object.entries(TIER_SUFFIXES)) {
    if (label.endsWith(suffix)) return tier
  }

  const suffix = /-([^-]+)$/.exec(number)?.[1]?.toUpperCase()
  return (suffix && TIER_NUMBER_SUFFIXES[suffix]) || ''
}

/** The leading run of digits, unpadded, or '' where there is none. */
function digits(raw: string | null | undefined): string {
  const found = /\d+/.exec(raw ?? '')
  return found ? String(Number(found[0])) : ''
}

function productRef(product: TcgProduct): ProductRef {
  /*
   * Every trailing bracket, not just the last one.
   *
   * Secrets of Power writes its gold run `Senator Chuchi - Voice for the
   * Voiceless (Serialized) (Gold)`. Reading one bracket left `(Serialized)`
   * stuck to the name, so it matched no card and the printing was dropped by
   * accident rather than on purpose - and `Serialized Gold` is not a printing
   * we quote, so now it is dropped on purpose.
   */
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
    // A numeric bracket is TCGplayer disambiguating two printings of one name,
    // not a tier - it repeats the collector number.
    tier: numeric ? '' : tier,
    number: digits(numeric ? tier : product.extendedData?.find((f) => f.name === 'Number')?.value),
  }
}

/**
 * Whether this product is a printing of the card or a different card entirely.
 *
 * The shop hangs six or seven printings off one name - hyperspace, prestige,
 * showcase, serialized - and only the first two are the same card to a reader
 * here. Prestige and serialized are chase printings whose price says nothing
 * about what the card costs, and letting them in would put a four-figure
 * serialized quote on a common. They stay out.
 */
function isPrinting(product: ProductRef): boolean {
  return printingOf(product.tier) !== undefined
}

/** Case-insensitive lookup into PRINTINGS, since the feed's casing varies. */
function printingOf(tier: string) {
  const match = Object.keys(PRINTINGS).find((key) => key.toLowerCase() === tier.toLowerCase())
  return match === undefined ? undefined : PRINTINGS[match]
}

/**
 * Which of a card's prices this product carries.
 *
 * Two eras to read, which is why the finish is taken from the product *and*
 * from the quote. Through Twilight the shop listed one product and quoted
 * `Normal` and `Foil` against it; from Jump to Lightspeed the foil is its own
 * product and the plain one carries no foil quote. Both end up at the same
 * four names.
 */
function printingVariant(printing: PrintingKind, finish: string): PriceVariant {
  const foil = printing.foil || finish === 'Foil'

  /*
   * The anchor is the card's own printing, whatever the shop calls it.
   *
   * Read absolutely this comes out wrong for the promo sets: the eight
   * hyperspace promos of Spark of Rebellion are the card - the catalog has no
   * plain twin for them - and labelling their only quote `Hyperspace` left
   * them looking unpriced. A printing is alternate only when the card already
   * has one of its own.
   */
  if (printing.anchor) return foil ? 'Standard Foil' : DEFAULT_VARIANT

  const named = printingOf(printing.printing)
  if (!named) return DEFAULT_VARIANT

  // Only where the shop sells the printing in two finishes; a showcase is
  // always foil, and a separate foil name for it would say nothing.
  return (named.foils && foil ? (named.foil ?? named.plain) : named.plain) as PriceVariant
}

/** What a product is a printing of, kept once so the backfill can reuse it. */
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
 * Which product is which card, decided by the most specific agreement first.
 *
 * Three keys, tried in order, each requiring the name to agree as well: the
 * collector number, the printing tier, then the bare name. A claim is only
 * made when exactly one unclaimed product and exactly one unclaimed card share
 * the key - an ambiguous key leaves both alone rather than pairing them off in
 * whatever order the feed happened to arrive in, which is the difference
 * between a card with no price and a card with the wrong one.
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

        // The one exception to one-for-one: a base and its three token pairings
        // are one card, so all three products point at it and the cheapest is
        // taken later.
        if (productsHere.length > 1 && productsHere.every((product) => product.bundled)) {
          for (const product of productsHere) paired.set(product.productId, cardsHere[0].id)
          takenCard.add(cardsHere[0].id)
          continue
        }

        /*
         * Otherwise the plain printing anchors the card and the foil is left
         * for the pass that attaches printings. A weekly-play group lists
         * `Armor of Fortune` and `Armor of Fortune (Foil)` under one name with
         * no number to tell them apart; treated as rivals they cancel out and
         * the whole set goes unpriced, which is how forty cards of Secrets of
         * Power lost their price.
         */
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

/** The two finishes the feed quotes against a product. */
const isFinish = (name: string): boolean => name === 'Normal' || name === 'Foil'

/**
 * The 7z on PATH, whichever of its names this machine ships.
 *
 * The archive uses PPMd, which no JavaScript 7z implementation handles, so the
 * decoding is shelled out. The name is not settled across distributions: the
 * production image installs Alpine's `p7zip`, which gives `7z`, while a modern
 * Arch or Debian box may only have `7zz` from the `7zip` package. All of them
 * take the same arguments, so the first one that answers wins.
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

/** The prices of one archived day, by group, straight off the 7z. */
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

    // Only this game's groups are unpacked: a day holds every game TCGplayer
    // sells, some four thousand files, and we want thirty of them.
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
   * The sets worth asking for prices on: the ones the catalog actually holds.
   *
   * Driven from our own sets rather than from TCGplayer's groups, because the
   * two only agree on the expansions. Every promo set is filed under a
   * different code on each side - `SOROP` here is `SOR-WPP` there - so the
   * pairing is the table in #constants/price_sets, and a set with no certain
   * pair is left unpriced rather than guessed at.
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

      // A set with no certain group stays unpriced; the groups that cannot be
      // matched by number are still imported, by name instead. A set can point
      // at several groups, and then it is imported once against each.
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
        /*
         * Only a product numbered against this set can say "the catalog is
         * missing a card". Everything else that failed to pair is a reprint, a
         * sealed box, or - in the groups TCGplayer builds by merging several of
         * swu-db's sets - a sibling set's card, and counting those would raise
         * an alarm on every run about nothing.
         */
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

      /*
       * One card can be reached through several products - a base sold with
       * each of its three tokens - and they would arrive at the upsert on one
       * key and fail the whole set. The cheapest wins rather than the first:
       * they are the same card to own, so the honest quote is what it takes to
       * get one, and first-wins would otherwise report whichever the feed
       * happened to list first.
       */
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

    return {
      set: target.set,
      imported: rows.length,
      cards: priced.size,
      otherPrintings,
      unmatched,
    }
  }

  /**
   * productId to cardId, for every target set. Built once per backfill: it
   * costs one request per set and is the same answer for every archived day.
   */
  async buildIndex(targets: PriceTarget[]): Promise<PriceIndex> {
    const index: PriceIndex = new Map()

    for (const target of targets) {
      const products = await fetchJson<TcgProduct>(
        `${TCGCSV}/${SWU_CATEGORY}/${target.groupId}/products`
      )
      // Merged rather than set: several of our sets can share one group, and
      // assigning would leave the group holding only the last set's cards.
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
   * One archived day, written to the history only.
   *
   * Never to `card_prices`: that table answers "what does this cost today", and
   * a backfill walking forward through last month would leave it holding a
   * price from whenever the loop happened to end.
   */
  async importArchivedDay(day: string, index: PriceIndex): Promise<BackfillDayResult> {
    const byGroup = await readArchivedDay(day, [...index.keys()])
    const stamp = DateTime.fromISO(day)

    /*
     * One row per card, printing and day, and the cheapest product wins.
     *
     * The same rule the live import follows, and for the same reason: a base is
     * sold bundled with each of its three tokens, so three products carry the
     * one card's plain price. Written straight out they collide on the history
     * table's own key and the whole backfill fails on the first base it meets.
     */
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
   * Which product is which card, for one set inside one group.
   *
   * The collector-number pass runs first and only where the group's numbering
   * can be trusted; whatever it leaves unpaired falls through to the tier and
   * the name. That order is why a numbered group still gets the stragglers -
   * the three cards whose number TCGplayer files differently from swu-db were
   * unpriced for no better reason than that nothing looked at them twice.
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

    /*
     * The card's other printings, once it is known which card it is.
     *
     * The hyperspace art and - since Jump to Lightspeed - the foil are their
     * own products with their own collector numbers, so nothing above reaches
     * them; they are the same card, and a reader wants all four prices next to
     * each other. They are found by the name the placed product already
     * carries, which is why this runs last: it needs an anchor, not a guess.
     *
     * A name that placed two different cards anchors nothing - four prize
     * tiers of one promo look alike here - so it is dropped rather than
     * guessed at, same rule as everywhere else.
     */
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
   * The catalog's side of the pairing.
   *
   * The judge filter is the one place a group is allowed to reject a card
   * outright, and it earns that: `Takedown` is one card of Store Showdown and
   * one of its judge sheet, numbered 1 on both, and the two groups list it at
   * the same number too. Nothing but the judgeness tells them apart, and
   * getting it wrong prices a judge promo off a prize card. It only applies
   * where a set is spread over several groups - a set with one group has
   * nowhere else its cards could go.
   */
  /**
   * Card names this group cannot settle on the name alone, because more than
   * one of our sets keeps a card by that name in it.
   *
   * Event Exclusive Promos holds one `Darth Vader - Dark Lord of the Sith`;
   * both the event set and the 2025 promos have a card of that name, and each
   * is imported against the group on its own, so a bare name hands the same
   * product to both - and the showcase promo, worth three figures, took the
   * event card's price. Where a name is contested like this the number or the
   * tier has to agree; where it is not, the name is the only thing left and it
   * is what prices the last few cards of the small groups.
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
