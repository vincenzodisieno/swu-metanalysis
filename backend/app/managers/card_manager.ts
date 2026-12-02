import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { Exception } from '@adonisjs/core/exceptions'
import Card from '#models/card'
import CardNameAlias from '#models/card_name_alias'
import CardTranslation from '#models/card_translation'
import DeckCard from '#models/deck_card'
import CardVariant from '#models/card_variant'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import type { ModifierMap } from '#managers/modifiers'
import { equals, type Filter } from '#managers/filters'
import {
  CATALOG_MODIFIERS,
  collectionView,
  facetValues,
  textSearch,
  type FacetValue,
} from '#managers/catalog_query'
import type { CardFacet } from '#constants/catalog'
import { CARD_FACETS } from '#constants/catalog'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import localeService from '#services/locale_service'
import {
  CARD_BASE_LOCALE,
  cardKey,
  cardNameKey,
  meleeSlug,
  SWUDB_ONLY_SETS,
  type CardLocale,
} from '#constants/cards'
import { DISPLAY_CURRENCY, headlinePrice } from '#constants/prices'
import CurrencyManager from '#managers/currency_manager'
import {
  isMainSet,
  borrowedByExpansionSql,
  catalogGroupSql,
  cardSectionSql,
  cardTierSql,
  catalogBlockSql,
  CATALOG_TAB_ORDER,
  isTokenSql,
  priceVariantSql,
  printingFamily,
  printingFamilySql,
  printingRank,
  printingRankSql,
  programmeRankSql,
  promoKitsSql,
  isYearPromoSet,
  CATALOG_GROUP_NAMES,
  SET_IN_ORDER,
} from '#constants/star_wars'

/**
 * The publisher's own card database, behind the official card search. Preferred
 * to swu-db, which links no printings to each other, has typos and misses runs.
 */
const OFFICIAL_API = 'https://admin.starwarsunlimited.com/api'

/** swudb.com's own JSON endpoints, the ones its set and card pages call. */
const SWUDB_API = 'https://swudb.com/api/card'
const SWUDB_IMAGES = 'https://swudb.com/images'

type SwudbSetInfo = {
  expansionName?: string | null
  printingGroups?: { printings?: { cardName?: string; cardNumber?: string }[] | null }[] | null
}

type SwudbPrintingInfo = {
  cardName?: string | null
  /** The subtitle, which swudb calls the title. */
  title?: string | null
  frontImagePath?: string | null
}

async function postSwudb<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${SWUDB_API}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'accept': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`swudb.com ${path} returned HTTP ${response.status}`)
  return (await response.json()) as T
}

const OFFICIAL_PAGE = 100

type OfficialEntry<T> = { id: number; attributes: T }

type OfficialNamed = { data?: { attributes?: { name?: string } } | null }
type OfficialNamedList = { data?: { attributes?: { name?: string } }[] | null }

type OfficialExpansion = {
  code?: string | null
  name?: string | null
  sortValue?: number | null
}

export type OfficialCard = {
  cardUid?: string | null
  title?: string | null
  subtitle?: string | null
  cardNumber?: number | string | null
  cost?: number | string | null
  power?: number | string | null
  hp?: number | string | null
  type?: OfficialNamed
  rarity?: OfficialNamed
  aspects?: OfficialNamedList
  arenas?: OfficialNamedList
  traits?: OfficialNamedList
  keywords?: OfficialNamedList
  variantTypes?: OfficialNamedList
  variantOf?: { data?: { attributes?: { cardUid?: string | null } } | null }
  artFront?: OfficialArt
  artBack?: OfficialArt
  // deployBox and epicAction are printed apart from the main text; `rules` holds
  // the publisher's rulings and errata, which belong to the card, not a printing.
  text?: string | null
  deployBox?: string | null
  epicAction?: string | null
  rules?: string | null
  unique?: boolean | null
  upgradePower?: number | string | null
  upgradeHp?: number | string | null
  artist?: string | null
  serialCode?: string | null
}

type OfficialArt = {
  data?: {
    attributes?: {
      url?: string
      formats?: Record<string, { url?: string }>
    }
  } | null
}

const named = (field?: OfficialNamed): string | null => field?.data?.attributes?.name ?? null

/**
 * Printing kinds missing from the publisher's variant list, keyed by the two
 * digits after the set in a serial code (`p26870070` is kind 87). Without them
 * the RQ event pack read as `Standard`, plain cards of the year set.
 */
const UNLISTED_VARIANTS: Record<string, string> = {
  '88': 'RQ Event Pack',
}

/**
 * The same gap in an expansion, whose serial code leads with the set number:
 * `06361125` is set 06, kind 36 (the Carbonite rose gold and gold prestiges).
 */
const UNLISTED_EXPANSION_VARIANTS: Record<string, string> = {
  '36': 'Serialized Prestige Rose Gold',
  '37': 'Serialized Prestige Gold',
}

/**
 * A printing can be two kinds at once (a foil weekly play): both names are kept,
 * joined, since the pair is what tells it from the plain weekly play.
 */
export const variantLabel = (card: OfficialCard, set: string): string => {
  const listed = namedList(card.variantTypes).join(' ')
  if (listed) return listed

  const serial = card.serialCode?.toUpperCase() ?? ''
  const code = serial.match(new RegExp(`^${set}(\\d{2})\\d{4}$`))?.[1]
  const kind = serial.match(/^\d{2}(\d{2})\d{3,4}$/)?.[1]
  return (
    (code && UNLISTED_VARIANTS[code]) || (kind && UNLISTED_EXPANSION_VARIANTS[kind]) || 'Standard'
  )
}

/** Oldest expansion first; see resolveNamesWith for why a reprint must not answer. */
const byFirstPrinting = (a: { card?: Card | null }, b: { card?: Card | null }) =>
  (a.card?.setSort ?? Number.MAX_SAFE_INTEGER) - (b.card?.setSort ?? Number.MAX_SAFE_INTEGER)

/**
 * First row wins, by key: an upsert batch holding a key twice fails on the
 * unique index, and the feed can repeat a row across pages.
 */
function unique<T>(rows: T[], keyOf: (row: T) => string): T[] {
  const seen = new Set<string>()
  return rows.filter((row) => {
    const key = keyOf(row)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export type VariantRow = {
  cardUid: string
  baseUid: string
  set: string
  setName: string | null
  setSort: number | null
  number: string
  variantType: string
  frontArt: string
  backArt: string | null
  rarity: string | null
}

const namedList = (field?: OfficialNamedList): string[] =>
  (field?.data ?? []).flatMap((entry) => (entry.attributes?.name ? [entry.attributes.name] : []))

/** The publisher's 300px `card` rendition; the original is several times heavier. */
const artUrl = (art?: OfficialArt): string | null => {
  const attributes = art?.data?.attributes
  if (!attributes) return null
  return attributes.formats?.card?.url ?? attributes.url ?? null
}

/**
 * The feed ignores a field selection and populates every relation (about 50 KB
 * a card), so it is read a page at a time to keep memory flat.
 */
async function fetchOfficial<T>(
  collection: string,
  filters: Record<string, string> = {},
  locale: CardLocale = CARD_BASE_LOCALE
): Promise<OfficialEntry<T>[]> {
  const rows: OfficialEntry<T>[] = []

  for (let page = 1; ; page += 1) {
    const query = new URLSearchParams({
      locale,
      // Without a stable order the feed may answer two pages from different
      // orderings, repeating some rows and skipping others.
      'sort': 'id:asc',
      'pagination[page]': String(page),
      'pagination[pageSize]': String(OFFICIAL_PAGE),
      ...filters,
    })

    const response = await fetch(`${OFFICIAL_API}/${collection}?${query}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(120_000),
    })
    if (!response.ok) {
      throw new Error(`the official card database returned HTTP ${response.status}`)
    }

    const payload = (await response.json()) as {
      data?: OfficialEntry<T>[]
      meta?: { pagination?: { pageCount?: number } }
    }

    rows.push(...(payload.data ?? []))
    if (page >= (payload.meta?.pagination?.pageCount ?? 0)) return rows
  }
}

/**
 * The set filter takes an expansion to mean it and its promos: a weekly-play
 * promo is browsed with the expansion it was printed alongside.
 */
const inSetFamily: Filter<typeof Card> = (query, filters) => {
  const value = filters.set
  if (typeof value !== 'string' || value === '') return query

  return query.whereRaw(`(${catalogGroupSql('cards')} = ? or ${borrowedByExpansionSql('cards')})`, [
    value,
    value,
  ])
}

/**
 * One row per version of a card rather than per card, so a prestige or showcase
 * is its own tile; its finishes stay behind it (see PRINTING_FAMILIES). Aliased
 * `cards` so the shared expressions read the printing's number, not the card's.
 */
function catalogSource(): string {
  return `(
    select printings.*, kit.name as kit, kit.rank as kit_rank from (
      select c.id, c.set, c.name, c.subtitle, c.type, c.aspects, c.arenas, c.traits,
             c.cost, c.power, c.hp, c.main_set, c.set_name, c.parent_set, c.set_sort,
             c.key, c.name_key, c.card_uid,
             -- What the filter panel narrows by; see CATALOG_MODIFIERS.
             c.keywords, c.is_unique, c.upgrade_power, c.upgrade_hp, c.artist,
             v.card_uid as printing_uid,
             -- The row id of the printing, which is what a collection counts.
             v.id as printing_id,
             v.set as printing_set,
             v.number, v.variant_type, v.front_art, v.back_art, v.rarity,
             -- Whether this is the version the card row itself is, which is
             -- what its prices are filed against; see familyPriceVariants.
             (v.variant_type = c.variant_type) as anchor,
             row_number() over family as rn,
             -- Every printing the tile stands for, so Count copies can move the
             -- foil and the hyperspace from the grid instead of the card page.
             json_agg(json_build_object(
               'id', v.id, 'variantType', v.variant_type, 'set', v.set, 'number', v.number
             )) over (family rows between unbounded preceding and unbounded following) as finishes
      from cards c
      join card_variants v on v.card_id = c.id
      window family as (
        partition by v.card_id, ${printingFamilySql('v')}
        order by ${printingRankSql('v')}, lpad(v.number, 4, '0')
      )
    ) printings
    -- A prize two kits handed out is a row under each; see PROMO_KITS.
    left join ${promoKitsSql()} kit
      on kit.set = printings.printing_set
      and kit.number = printings.number
      and printings.variant_type like kit.pattern
    where rn = 1
  ) as cards`
}

/** One part of a catalog view and where it starts; see CardManager.catalogIndex. */
export type CatalogPart = {
  kind: 'leader' | 'base' | 'aspect' | 'neutral' | 'version' | 'section' | 'token'
  /** The aspect, the version or the section's own heading, where the kind has one. */
  value: string | null
  offset: number
}

/**
 * The binder part a tile sits in, in print order: leaders, bases, cards by
 * first aspect, special versions. A promo set's own headings win.
 */
function catalogPartOf(card: Card): Omit<CatalogPart, 'offset'> {
  const family = printingFamily(card.variantType ?? 'Standard')
  if (card.section) return { kind: 'section', value: card.section }
  if (family !== 'Standard') return { kind: 'version', value: family }
  if (/token/i.test(card.type)) return { kind: 'token', value: null }
  if (card.type === 'Leader') return { kind: 'leader', value: null }
  if (card.type === 'Base') return { kind: 'base', value: null }
  const aspect = (card.aspects ?? [])[0]
  return aspect ? { kind: 'aspect', value: aspect } : { kind: 'neutral', value: null }
}

const round2 = (value: number) => Number(value.toFixed(2))

/** Numeric fields arrive as strings on some cards and numbers on others. */
function asNumber(value: number | string | null | undefined): number | null {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export type SwuSetInfo = {
  code: string
  name: string
  /** The expansion a weekly-play set belongs to, where it is filed apart. */
  parentSet: string | null
  mainSet: boolean
  /** The publisher's own ordering, which is release order. */
  sortValue: number | null
}

export type CardPriceSeries = {
  /** The `card_variants` row, which is what a collection counts. */
  printingId: number
  variant: string
  frontArt: string | null
  backArt: string | null
  /** The set and number this printing carries, which differ from the card's. */
  set: string | null
  number: string | null
  amount: number | null
  low: number | null
  currency: string
  source: string
  day: string | null
  days: string[]
  prices: (number | null)[]
}

/**
 * The finishes of one version, priced or not: an unquoted finish is sent with
 * nulls rather than dropped, since which finishes exist is itself an answer.
 */
export type CardPrices = { variants: CardPriceSeries[] }

export type CardNeighbour = {
  id: number
  name: string
  subtitle: string | null
  set: string
  number: string
}

export type CardNeighbours = {
  previous: CardNeighbour | null
  next: CardNeighbour | null
  /** Where this card sits among those that have the version, counting from 1. */
  position: number
  total: number
}

export type CardPrintingOption = {
  id: number
  variantType: string
  set: string
  setName: string | null
  number: string
  rarity: string | null
  frontArt: string
  backArt: string | null
}

export type UnresolvedDeck = {
  entryId: number
  player: string | null
  tournamentId: number
  tournament: string
  date: string | null
}

export type UnresolvedName = {
  name: string
  slot: 'deck' | 'leader' | 'base'
  entries: number
  tournaments: number
  lastSeen: string | null
  decks: UnresolvedDeck[]
}

const UNRESOLVED_DECK_SAMPLE = 8

/**
 * Every unresolved name, whichever field it was scraped into. `Unknown` is left
 * out: the importer writes it when the standings gave no deck at all.
 */
const UNRESOLVED_ROWS = `
  select 'deck' as slot, deck_cards.name, entries.id as entry_id, players.name as player,
         tournaments.id as tournament_id, tournaments.location, tournaments.date
  from deck_cards
  join entries on entries.id = deck_cards.entry_id
  join players on players.id = entries.player_id
  join tournaments on tournaments.id = entries.tournament_id
  where deck_cards.card_id is null and deck_cards.name <> 'Unknown'
  union all
  select 'leader', entries.leader_name, entries.id, players.name,
         tournaments.id, tournaments.location, tournaments.date
  from entries
  join players on players.id = entries.player_id
  join tournaments on tournaments.id = entries.tournament_id
  where entries.leader_card_id is null and entries.leader_name <> 'Unknown'
  union all
  select 'base', entries.base_name, entries.id, players.name,
         tournaments.id, tournaments.location, tournaments.date
  from entries
  join players on players.id = entries.player_id
  join tournaments on tournaments.id = entries.tournament_id
  where entries.base_card_id is null and entries.base_name <> 'Unknown'
`

export type CatalogSet = {
  code: string
  name: string | null
  mainSet: boolean
  sortValue: number | null
  cards: number
}

export type CardArtEntry = {
  /** Normalised lookup key, see #constants/cards. */
  k: string
  /**
   * The image URL itself: the publisher's art has hashed file names, so there is
   * no address to derive from set and number.
   */
  f: string
  /** Deployed side of a leader, where it has one. */
  b: string | null
  /** Leader, Base, Unit, Event, Upgrade. */
  t: string
}

/**
 * Which pass answered a name, in the order they are tried: the catalog's
 * spelling (`exact`), the bare name where it reaches one card (`name`), another
 * language's name and subtitle, or name alone, and last a hand-written alias.
 */
export const RESOLUTION_ROUTES = [
  'exact',
  'name',
  'translated',
  'translated-name',
  'alias',
] as const

export type ResolutionRoute = (typeof RESOLUTION_ROUTES)[number]

export type Resolution = { byKey: Map<string, Card>; routes: Map<string, ResolutionRoute> }

export type AliasVerdict = {
  id: number
  key: string
  name: string
  verdict: 'needed' | 'redundant' | 'guess'
  card: { id: number; name: string; subtitle: string | null; set: string } | null
  writtenBy: string | null
  writtenAt: string | null
}

export default class CardManager extends ReadManager<typeof Card> {
  protected model = Card
  protected filters: Filter<typeof Card>[] = [
    inSetFamily,
    equals<typeof Card>('type'),
    textSearch,
    (query, filters) => collectionView(query, filters.collection, this.owner),
  ]

  protected modifiers: ModifierMap = CATALOG_MODIFIERS

  /** The tab being read, so preload can tell a set's own cards from borrowed ones. */
  private tab: string | null = null

  /** Whose collection `collection` narrows by; null for a reader with no account. */
  private owner: number | null = null

  /** Rows for their order and kind only, without prices or translations; see catalogIndex. */
  private lean = false

  /**
   * Set by the controller from the session, never from a list parameter: a user
   * id in the query string would read somebody else's collection.
   */
  forOwner(userId: number | null | undefined): this {
    this.owner = userId ?? null
    return this
  }

  /**
   * Offsets where each part of a catalog view starts (leaders, bases, aspects,
   * special versions), so the side rail can jump past what the paged grid has
   * loaded. Capped: a view of the whole catalog has no parts worth a rail.
   */
  async catalogIndex(
    params: Parameters<ReadManager<typeof Card>['list']>[0] = {}
  ): Promise<CatalogPart[]> {
    this.lean = true
    const PAGE = 500
    const MAX = 3000
    const parts: CatalogPart[] = []
    let offset = 0

    for (let page = 1; offset < MAX; page++) {
      const rows = await this.list({ ...params, page, perPage: PAGE })
      for (const card of rows.all()) {
        const part = catalogPartOf(card)
        const key = `${part.kind}:${part.value ?? ''}`
        if (!parts.some((entry) => `${entry.kind}:${entry.value ?? ''}` === key)) {
          parts.push({ ...part, offset })
        }
        offset += 1
      }
      if (page >= rows.getMeta().lastPage) break
    }
    this.lean = false
    return parts.length > 1 ? parts : []
  }

  async list(params: Parameters<ReadManager<typeof Card>['list']>[0] = {}) {
    this.tab = typeof params.set === 'string' && params.set !== '' ? params.set : null
    const page = await super.list(params)
    this.localise(page.all())

    return page
  }

  /**
   * Lays the reader's language over the rows in place, field by field, since a
   * translation can lack single fields. `name` and `type` are never touched: the
   * name is a proper noun, and the catalog filters and groups by the type.
   */
  private localise(cards: Card[]): Card[] {
    if (localeService.isBase()) return cards

    for (const card of cards) {
      const translation = card.translations?.[0]
      if (!translation) continue

      card.subtitle = translation.subtitle ?? card.subtitle
      card.setName = translation.setName ?? card.setName
      if (translation.traits?.length) card.traits = translation.traits
      if (translation.arenas?.length) card.arenas = translation.arenas
      if (translation.keywords?.length) card.keywords = translation.keywords

      // A set is translated weeks after release: until then the English text
      // beats an empty rules box.
      card.text = translation.text ?? card.text
      card.deployBox = translation.deployBox ?? card.deployBox
      card.epicAction = translation.epicAction ?? card.epicAction

      // The art is the printing's: only the anchor row, the version the card row
      // describes, takes the translation's art, or every prestige would show the
      // plain picture. The rarity is the printing's too, so it is left alone.
      const anchor = (card as unknown as { $extras?: { anchor?: boolean } }).$extras?.anchor
      if (anchor !== false) {
        card.frontArt = translation.frontArt ?? card.frontArt
        card.backArt = translation.backArt ?? card.backArt
      }
    }

    return cards
  }

  async get(id: number | string) {
    const [card] = this.localise([await super.get(id)])

    return card
  }

  protected preload(query: ModelQueryBuilderContract<typeof Card, Card>, context: QueryContext) {
    super.preload(query, context)

    // Preloaded rather than joined: the list reads from a raw subquery, and a
    // join would have to be written inside it.
    if (!localeService.isBase() && !this.lean) {
      query.preload('translations', (translations) =>
        translations.where('locale', localeService.get())
      )
    }

    if (context === 'list') {
      query
        // One row per version rather than per card; see catalogSource.
        .from(db.raw(catalogSource()) as never)
        // Resolved in SQL so the ordering below can reuse the expression.
        .select('cards.*')
        .select(db.raw(`${cardSectionSql('cards')} as section`))
        .select(db.raw(`${cardTierSql('cards')} as tier`))
        // Every finish's price: the detail quotes them all; see Card.price.
        .if(!this.lean, (lean) => lean.preload('prices'))
        /*
         * Ordering by heading rather than by set keeps a section whole, since a
         * year promo set's programmes interleave by number. `number` is a string
         * (a few are not integers), so it is padded: unpadded, 10 sorts before 2.
         */
        .orderByRaw(`${catalogBlockSql('cards')} asc`)

      /*
       * A heading sorts by its lowest collector number, not its name: promo sets
       * print in programme order, but a programme's numbers are not one run, so
       * raw numbers would split it. The set prefix stops a 2026 card from placing
       * a heading's 2025 block.
       */
      const order = `min(cards.set || lpad(cards.number, 4, '0')) over (partition by`
      query
        // Championship prizes close a set rather than open it; see PROGRAMME_ORDER.
        .orderByRaw(`${programmeRankSql('cards')} asc`)
        // Kits in the order the events ran, unlisted printings last; see PROMO_KITS.
        .orderByRaw('cards.kit_rank asc nulls last')
        .orderByRaw(`${order} ${cardSectionSql('cards')}) asc nulls first`)
        .orderByRaw(`${cardSectionSql('cards')} asc nulls first`)
        // A tier sorts by its highest number: a kit reuses older, lower-numbered
        // cards, which pulled its tier ahead when the lowest decided.
        .orderByRaw(
          `max(cards.set || lpad(cards.number, 4, '0')) over (partition by ${cardSectionSql('cards')}, ${cardTierSql('cards')}) asc nulls first`
        )
        .orderByRaw(`${cardTierSql('cards')} asc nulls first`)
        .orderByRaw(`${isTokenSql('cards')} asc`)

      // A borrowed prize closes the heading it joins; ranked earlier it split the
      // heading in two. See borrowedByExpansionSql.
      if (this.tab !== null) {
        query.orderByRaw(`case when ${catalogGroupSql('cards')} = ? then 0 else 1 end asc`, [
          this.tab,
        ])
      }

      query.orderBy('set', 'asc').orderByRaw("lpad(number, 4, '0') asc")
    }
    return query
  }

  /** Every trait, keyword and artist with its card count: filter options and facet pages. */
  async facets(): Promise<Record<CardFacet, FacetValue[]>> {
    const locale = localeService.isBase() ? null : localeService.get()
    const result = {} as Record<CardFacet, FacetValue[]>

    // In sequence: they share the request's transaction, which is one connection.
    for (const [facet, column] of Object.entries(CARD_FACETS) as [
      CardFacet,
      (typeof CARD_FACETS)[CardFacet],
    ][]) {
      result[facet] = await facetValues(column, locale)
    }

    return result
  }

  /**
   * Printings of a set only swudb.com has, attached to the cards they reprint by
   * name and subtitle, newest expansion first. The set page omits subtitles, so
   * each printing is fetched again; printings of unknown cards are skipped.
   */
  async swudbOnlyVariants(code: string): Promise<VariantRow[]> {
    const info = await postSwudb<SwudbSetInfo>('getSetInfo', {
      expansionAbbreviation: code,
      fullSet: false,
    })
    const numbers = (info.printingGroups ?? [])
      .flatMap((group) => group.printings ?? [])
      .map((printing) => printing.cardNumber)
      .filter((number): number is string => Boolean(number))

    const rows: VariantRow[] = []
    for (const number of numbers) {
      const printing = await postSwudb<SwudbPrintingInfo>('getPrintingInfo', {
        expansionAbbreviation: code,
        cardNumber: number,
        isFoil: null,
        language: '',
        stamp: null,
      })
      if (!printing.cardName) continue

      const owner = await Card.query({ client: transactionService.getTransaction() })
        .where('key', cardKey(printing.cardName, printing.title || undefined))
        .orderBy('main_set', 'desc')
        .orderByRaw('set_sort desc nulls last')
        .first()
      if (!owner?.cardUid) continue

      rows.push({
        // A placeholder until the feed publishes the set; see retireSwudbPrintings.
        cardUid: `swudb-${code}-${number}`,
        baseUid: owner.cardUid,
        set: code,
        setName: info.expansionName ?? code,
        setSort: SWUDB_ONLY_SETS[code]?.sortValue ?? null,
        number,
        variantType: SWUDB_ONLY_SETS[code]?.variantType ?? 'Promo',
        frontArt: printing.frontImagePath
          ? `${SWUDB_IMAGES}${printing.frontImagePath}`
          : owner.frontArt,
        backArt: null,
        rarity: null,
      })
    }
    return rows
  }

  /**
   * Once the feed publishes a swudb-only set, moves collections, loans and wishes
   * onto the official twin (same set and number) and deletes the swudb row. Where
   * a reader holds both, copies add up, loans follow the survivor, and the larger
   * wish stands, since a wish is the total wanted.
   */
  async retireSwudbPrintings(codes: string[]): Promise<number> {
    if (codes.length === 0) return 0
    const trx = transactionService.getTransaction()

    const pairs = await trx.rawQuery(
      `select old.id as "oldId", fresh.id as "newId", fresh.card_id as "newCardId"
       from card_variants old
       join card_variants fresh
         on fresh.set = old.set and fresh.number = old.number
        and fresh.card_uid not like 'swudb-%'
       where old.set = any(:codes) and old.card_uid like 'swudb-%'`,
      { codes }
    )

    for (const pair of pairs.rows as { oldId: number; newId: number; newCardId: number }[]) {
      const ids = { old: pair.oldId, fresh: pair.newId, card: pair.newCardId }
      const twin = `twin.user_id = moved.user_id
        and coalesce(twin.locale, '') = coalesce(moved.locale, '')
        and twin.card_variant_id = :fresh and moved.card_variant_id = :old`

      await trx.rawQuery(
        `update loans set collection_item_id = twin.id
         from collection_items moved, collection_items twin
         where loans.collection_item_id = moved.id and ${twin}`,
        ids
      )
      await trx.rawQuery(
        `update collection_items twin set quantity = twin.quantity + moved.quantity
         from collection_items moved
         where ${twin}`,
        ids
      )
      await trx.rawQuery(
        `delete from collection_items moved using collection_items twin where ${twin}`,
        ids
      )
      await trx.rawQuery(
        `update collection_items set card_variant_id = :fresh where card_variant_id = :old`,
        ids
      )

      const wish = `twin.user_id = moved.user_id and twin.card_key = moved.card_key
        and twin.card_variant_id = :fresh and moved.card_variant_id = :old`
      await trx.rawQuery(
        `update wishlist_items twin set quantity = greatest(twin.quantity, moved.quantity)
         from wishlist_items moved where ${wish}`,
        ids
      )
      await trx.rawQuery(
        `delete from wishlist_items moved using wishlist_items twin where ${wish}`,
        ids
      )
      await trx.rawQuery(
        `update wishlist_items set card_variant_id = :fresh, card_id = :card
         where card_variant_id = :old`,
        ids
      )

      await trx.rawQuery(`delete from card_variants where id = :old`, ids)
    }

    return pairs.rows.length
  }

  /**
   * Every expansion the publisher lists, read from the feed so a new set appears
   * on its own; which count as expansions is still SET_IN_ORDER's call.
   */
  async catalogSets(): Promise<SwuSetInfo[]> {
    const expansions = await fetchOfficial<OfficialExpansion>('card-expansions')

    return expansions
      .filter((entry) => entry.attributes.code)
      .map((entry) => {
        const code = entry.attributes.code!.toUpperCase()
        const parent = code.endsWith('P') ? code.slice(0, -1) : null

        return {
          code,
          name: entry.attributes.name ?? code,
          // Weekly play has its own `<set>P` code from Jump to Lightspeed on. Only
          // codes naming a real expansion are paired, not any promo ending in P.
          parentSet: parent && isMainSet(parent) ? parent : null,
          mainSet: isMainSet(code),
          sortValue: entry.attributes.sortValue ?? null,
        }
      })
      .sort((a, b) => (a.sortValue ?? 0) - (b.sortValue ?? 0))
  }

  /**
   * One set in one language, laid over the imported cards. Joined on `cardUid`,
   * which is stable across languages, where a title is not unique enough. A card
   * with no row in the language falls back to English.
   */
  async importSetTranslations(
    set: string,
    locale: CardLocale,
    setName: string | null
  ): Promise<number> {
    if (locale === CARD_BASE_LOCALE) return 0

    const entries = await fetchOfficial<OfficialCard>(
      'cards',
      { 'filters[expansion][code][$eq]': set.toUpperCase() },
      locale
    )

    const trx = transactionService.getTransaction()
    const existing = await Card.query({ client: trx })
      .where('set', set.toUpperCase())
      .select('id', 'cardUid')
    const byUid = new Map(existing.map((card) => [card.cardUid, card.id]))

    const rows = entries
      .map((entry) => entry.attributes)
      .filter((card) => card.cardUid && byUid.has(card.cardUid))
      .map((card) => ({
        cardId: byUid.get(card.cardUid!)!,
        locale,
        subtitle: card.subtitle || null,
        // Names are translated too: Admiral Ackbar is Almirante Ackbar in Spanish.
        name: card.title!,
        // Decklists in this language write the card with and without the subtitle.
        key: cardKey(card.title!, card.subtitle || undefined),
        nameKey: cardKey(card.title!),
        // No melee slug: melee builds it from the English name, and
        // card_translations has no column for it (writing one broke the import).
        type: named(card.type),
        traits: namedList(card.traits),
        arenas: namedList(card.arenas),
        keywords: namedList(card.keywords),
        text: card.text || null,
        deployBox: card.deployBox || null,
        epicAction: card.epicAction || null,
        rarity: named(card.rarity),
        setName,
        frontArt: artUrl(card.artFront),
        backArt: artUrl(card.artBack),
      }))

    if (rows.length > 0) {
      await CardTranslation.updateOrCreateMany(['cardId', 'locale'], rows, { client: trx })
    }

    return rows.length
  }

  /**
   * One expansion's cards and printings. A printing of another set's card (every
   * promo) may come before that card is imported, so it is returned as `deferred`
   * for the job to flush once every set is in.
   */
  async importSet(
    set: string,
    info?: SwuSetInfo
  ): Promise<{ imported: number; skipped: number; cards: string[]; deferred: VariantRow[] }> {
    const entries = await fetchOfficial<OfficialCard>('cards', {
      'filters[expansion][code][$eq]': set.toUpperCase(),
    })

    const mainSet = info?.mainSet ?? isMainSet(set)
    const printings = entries
      .map((entry) => entry.attributes)
      .filter((card) => card.cardUid && card.title && card.cardNumber !== null)
      .filter((card) => artUrl(card.artFront) !== null)

    const cards = printings
      .filter((card) => !card.variantOf?.data)
      .map((card) => ({
        cardUid: card.cardUid!,
        variantOfUid: null,
        set: set.toUpperCase(),
        number: String(card.cardNumber),
        name: card.title!,
        subtitle: card.subtitle || null,
        key: cardKey(card.title!, card.subtitle || undefined),
        nameKey: cardKey(card.title!),
        meleeSlug: meleeSlug(card.title!, card.subtitle),
        type: named(card.type) ?? 'Unknown',
        aspects: namedList(card.aspects),
        arenas: namedList(card.arenas),
        traits: namedList(card.traits),
        cost: asNumber(card.cost),
        power: asNumber(card.power),
        hp: asNumber(card.hp),
        rarity: named(card.rarity),
        text: card.text || null,
        deployBox: card.deployBox || null,
        epicAction: card.epicAction || null,
        rules: card.rules || null,
        keywords: namedList(card.keywords),
        isUnique: card.unique === true,
        upgradePower: asNumber(card.upgradePower),
        upgradeHp: asNumber(card.upgradeHp),
        artist: card.artist || null,
        frontArt: artUrl(card.artFront)!,
        backArt: artUrl(card.artBack),
        mainSet,
        setName: info?.name ?? null,
        parentSet: info?.parentSet ?? null,
        setSort: info?.sortValue ?? null,
        variantType: variantLabel(card, set.toUpperCase()),
      }))

    const trx = transactionService.getTransaction()
    const fresh = unique(cards, (row) => row.cardUid)
    if (fresh.length > 0) await Card.updateOrCreateMany(['cardUid'], fresh, { client: trx })

    const variants: VariantRow[] = printings.map((card) => ({
      cardUid: card.cardUid!,
      // The plain printing is a variant of itself, so all printings are read alike.
      baseUid: card.variantOf?.data?.attributes?.cardUid ?? card.cardUid!,
      set: set.toUpperCase(),
      setName: info?.name ?? null,
      setSort: info?.sortValue ?? null,
      number: String(card.cardNumber),
      variantType: variantLabel(card, set.toUpperCase()),
      frontArt: artUrl(card.artFront)!,
      backArt: artUrl(card.artBack),
      rarity: named(card.rarity),
    }))

    const written = await this.importVariants(variants)

    return {
      imported: fresh.length,
      skipped: entries.length - printings.length,
      cards: fresh.map(
        (row) => `${row.number} ${row.name}${row.subtitle ? ` | ${row.subtitle}` : ''}`
      ),
      deferred: variants.filter((row) => !written.has(row.cardUid)),
    }
  }

  /**
   * Returns the uids written; printings whose card is not imported yet are left
   * out, for the caller to retry once more expansions are in.
   */
  async importVariants(rows: VariantRow[]): Promise<Set<string>> {
    if (rows.length === 0) return new Set()

    const trx = transactionService.getTransaction()
    const owners = await trx.rawQuery(
      `select id, card_uid from cards where card_uid = any(:uids)`,
      { uids: [...new Set(rows.map((row) => row.baseUid))] }
    )

    const cardIds = new Map(
      (owners.rows as { id: number; card_uid: string }[]).map((row) => [row.card_uid, row.id])
    )

    const ready = rows.flatMap((row) => {
      const cardId = cardIds.get(row.baseUid)
      if (cardId === undefined) return []

      const printing = { ...row, baseUid: undefined }
      delete printing.baseUid
      return [{ ...printing, cardId }]
    })

    const fresh = unique(ready, (row) => row.cardUid)
    if (fresh.length > 0) {
      await CardVariant.updateOrCreateMany(['cardUid'], fresh, { client: trx })
    }
    return new Set(fresh.map((row) => row.cardUid))
  }

  /**
   * Retries every row with a name and no card against the catalog as it stands:
   * names resolve once at import, so a card added later, or a change of source,
   * would otherwise leave them unresolved for good.
   */
  async relinkByName(): Promise<{ deckCards: number; leaders: number; bases: number }> {
    const trx = transactionService.getTransaction()

    const pending = await trx.rawQuery(
      `select distinct name from deck_cards where card_id is null
       union
       select distinct leader_name from entries where leader_card_id is null
       union
       select distinct base_name from entries where base_card_id is null`
    )

    const names = (pending.rows as { name: string | null }[])
      .map((row) => row.name)
      .filter((name): name is string => Boolean(name))
    if (names.length === 0) return { deckCards: 0, leaders: 0, bases: 0 }

    const resolved = await this.resolveByName(names)
    if (resolved.size === 0) return { deckCards: 0, leaders: 0, bases: 0 }

    // One update per name, not per row: deck_cards runs to a quarter million rows.
    let deckCards = 0
    let leaders = 0
    let bases = 0

    // Walked by raw name, not the map's keys: the map is keyed by the normalised
    // form, and the columns hold the label as written, so a key matches no row.
    for (const name of names) {
      const card = resolved.get(cardKey(name)) ?? resolved.get(cardNameKey(name))
      if (!card) continue

      const slots = await trx.rawQuery(
        `update deck_cards set card_id = :id where card_id is null and name = :name`,
        { id: card.id, name }
      )
      const leader = await trx.rawQuery(
        `update entries set leader_card_id = :id where leader_card_id is null and leader_name = :name`,
        { id: card.id, name }
      )
      const base = await trx.rawQuery(
        `update entries set base_card_id = :id where base_card_id is null and base_name = :name`,
        { id: card.id, name }
      )
      deckCards += slots.rowCount ?? 0
      leaders += leader.rowCount ?? 0
      bases += base.rowCount ?? 0
    }

    return { deckCards, leaders, bases }
  }

  /**
   * Current price and daily history, in euro, for the finishes of one version;
   * other versions are their own grid entries, priced when opened.
   */
  async pricesFor(cardId: number | string, printing?: string | null): Promise<CardPrices> {
    const trx = transactionService.getTransaction()
    const id = Number(cardId)
    const family = printing ? printingFamily(printing) : null

    /*
     * Printings lead and prices follow, so an unquoted printing still shows. The
     * join goes through the card because a price is filed under the shop's name
     * for the finish; see priceVariantSql.
     */
    const priceVariant = priceVariantSql('c', 'v')
    const printings = await trx.rawQuery(
      `select v.id, v.variant_type as variant, ${priceVariant} as price_variant,
              v.front_art, v.back_art, v.set, v.number,
              p.market, p.low, p.mid, p.currency, p.source,
              to_char(p.fetched_at, 'YYYY-MM-DD') as day
       from card_variants v
       join cards c on c.id = v.card_id
       left join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariant}
       where v.card_id = :id
         and (:family = '' or ${printingFamilySql('v')} = :family)
       -- Two printings of one rank, a promo reprinted in a later promo set, in
       -- the order they came out rather than in whatever order they come back.
       order by v.set_sort nulls last, lpad(v.number, 4, '0')`,
      // '' rather than null: a bound null would need a cast on both sides to compare.
      { id, family: family ?? '' }
    )
    const history = await trx.rawQuery(
      `select variant, to_char(day, 'YYYY-MM-DD') as day, coalesce(market, low) as price
       from card_price_points where card_id = :id order by day`,
      { id }
    )

    const toNumber = (value: unknown) =>
      value === null || value === undefined ? null : Number(value)

    // Today's rate for the whole history; see CurrencyManager for why.
    const rate = await new CurrencyManager().rate()
    const convert = (value: number | null) =>
      value === null || rate === null ? null : round2(value * rate)

    const points = new Map<string, { day: string; price: number | null }[]>()
    for (const row of history.rows as Record<string, unknown>[]) {
      const variant = String(row.variant)
      const series = points.get(variant) ?? []
      series.push({ day: String(row.day), price: convert(toNumber(row.price)) })
      points.set(variant, series)
    }

    const rows = printings.rows as Record<string, unknown>[]

    return {
      // The plain printing first; see PRINTING_FAMILIES.
      variants: rows
        .sort((a, b) => printingRank(String(a.variant)) - printingRank(String(b.variant)))
        .map((row) => {
          const variant = String(row.variant)
          const amount = headlinePrice({
            market: toNumber(row.market),
            low: toNumber(row.low),
            mid: toNumber(row.mid),
          })
          const series = points.get(String(row.price_variant)) ?? []

          return {
            printingId: Number(row.id),
            variant,
            frontArt: row.front_art === null ? null : String(row.front_art),
            backArt: row.back_art === null ? null : String(row.back_art),
            set: row.set === null ? null : String(row.set),
            number: row.number === null ? null : String(row.number),
            amount: amount === null ? null : (convert(amount) ?? amount),
            low: convert(toNumber(row.low)),
            currency: rate === null ? String(row.currency ?? 'USD') : DISPLAY_CURRENCY,
            source: String(row.source ?? 'tcgplayer'),
            day: row.day === null || row.day === undefined ? null : String(row.day),
            days: series.map((point) => point.day),
            prices: series.map((point) => point.price),
          }
        }),
    }
  }

  /**
   * Every name a decklist or standing carries that reaches no card. Nothing else
   * surfaces them: the deck still renders, so a misspelling can go unnoticed for
   * months. Grouped by name, since one spelling is one problem, with a capped
   * sample of decks as evidence.
   */
  async unresolvedNames(): Promise<UnresolvedName[]> {
    const trx = transactionService.getTransaction()

    const counts = await trx.rawQuery(
      `with unresolved as (
         ${UNRESOLVED_ROWS}
       )
       select slot, name,
              count(distinct entry_id)::int as entries,
              count(distinct tournament_id)::int as tournaments,
              to_char(max(date), 'YYYY-MM-DD') as last_seen
       from unresolved
       group by slot, name
       order by entries desc, name asc`
    )

    // A capped sample per name, newest first: a name that stopped appearing is
    // already fixed.
    const decks = await trx.rawQuery(
      `with unresolved as (
         ${UNRESOLVED_ROWS}
       ),
       ranked as (
         select distinct on (slot, name, entry_id)
                slot, name, entry_id, player, tournament_id, location, date
         from unresolved
       )
       select * from (
         select slot, name, entry_id, player, tournament_id, location,
                to_char(date, 'YYYY-MM-DD') as date,
                row_number() over (partition by slot, name order by date desc, entry_id desc) as rank
         from ranked
       ) sample
       where rank <= :limit`,
      { limit: UNRESOLVED_DECK_SAMPLE }
    )

    const samples = new Map<string, UnresolvedDeck[]>()
    for (const row of decks.rows as Record<string, unknown>[]) {
      const key = `${row.slot}|${row.name}`
      const list = samples.get(key) ?? []
      list.push({
        entryId: Number(row.entry_id),
        player: row.player === null ? null : String(row.player),
        tournamentId: Number(row.tournament_id),
        tournament: String(row.location),
        date: row.date === null ? null : String(row.date),
      })
      samples.set(key, list)
    }

    return (counts.rows as Record<string, unknown>[]).map((row) => ({
      name: String(row.name),
      slot: String(row.slot) as UnresolvedName['slot'],
      entries: Number(row.entries),
      tournaments: Number(row.tournaments),
      lastSeen: row.last_seen === null ? null : String(row.last_seen),
      decks: samples.get(`${row.slot}|${row.name}`) ?? [],
    }))
  }

  /** How long the list above is, counted the same way, without building it. */
  async unresolvedCount(): Promise<number> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select count(*)::int as names
       from (select distinct slot, name from (${UNRESOLVED_ROWS}) unresolved) names`
    )

    return Number((result.rows as Record<string, unknown>[])[0]?.names ?? 0)
  }

  static get sets(): readonly string[] {
    return SET_IN_ORDER
  }

  /**
   * The sets the catalog holds, read from the cards: SET_IN_ORDER lists only the
   * meta's expansions and would hide the rest.
   */
  async setsInCatalog(): Promise<CatalogSet[]> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery(
      `select ${catalogGroupSql('cards')} as code,
              max(set_name) filter (where main_set or parent_set is null) as name,
              bool_or(main_set) as main,
              max(set_sort) as sort,
              count(*)::int as cards
       from cards group by 1`
    )

    const sets: CatalogSet[] = (result.rows as Record<string, unknown>[]).map((row) => {
      const code = String(row.code)
      return {
        code,
        name: CATALOG_GROUP_NAMES[code] ?? (row.name === null ? null : String(row.name)),
        mainSet: Boolean(row.main),
        sortValue: row.sort === null ? null : Number(row.sort),
        cards: Number(row.cards ?? 0),
      }
    })

    // Negated: the publisher's ordering runs oldest to newest.
    const releaseRank = (set: CatalogSet) => -(set.sortValue ?? 0)

    // Expansions, then year promo sets, then the fixed running order: the tab
    // strip scrolls, so this decides which sets are reachable without dragging.
    const band = (set: CatalogSet) => {
      if (set.mainSet) return 0
      if (isYearPromoSet(set.code)) return 1
      const fixed = (CATALOG_TAB_ORDER as readonly string[]).indexOf(set.code)
      return fixed === -1 ? CATALOG_TAB_ORDER.length + 2 : fixed + 2
    }

    return sets.sort((a, b) => {
      const bands = band(a) - band(b)
      if (bands !== 0) return bands

      // Newest first inside a band: expansions by release, year promo sets by year.
      if (isYearPromoSet(a.code)) return b.code.localeCompare(a.code)

      const rank = releaseRank(a)
      const other = releaseRank(b)
      if (rank !== other) return rank - other

      return (a.name ?? a.code).localeCompare(b.name ?? b.code)
    })
  }

  /**
   * The catalog for a picker: `list()` returns one row per version under a single
   * card id, which a picker renders as duplicate keys. Expansions only, since a
   * decklist only ever attaches to a main-set card.
   */
  async searchCatalog(term: string, types: string[], limit = 20): Promise<Card[]> {
    const trx = transactionService.getTransaction()
    const query = Card.query({ client: trx }).where('mainSet', true)

    if (types.length > 0) query.whereIn('type', types)
    if (term !== '') {
      const like = `%${term.replace(/[%_\\]/g, (char) => `\\${char}`)}%`
      query.where((builder) => builder.whereILike('name', like).orWhereILike('subtitle', like))
    }

    return query.orderBy('name', 'asc').orderBy('subtitle', 'asc').limit(limit)
  }

  /**
   * The printings melee itself linked to, by slug. Tried before any name: a slug
   * identifies a card where a name may not (five Millennium Falcons). Expansions
   * only, for the reason in resolveNamesWith.
   */
  async resolveBySlug(slugs: string[]): Promise<Map<string, Card>> {
    const wanted = [...new Set(slugs.filter(Boolean))]
    if (wanted.length === 0) return new Map()

    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .where('mainSet', true)
      .whereIn('meleeSlug', wanted)
      .orderBy('setSort', 'asc')
      .orderBy('id', 'asc')

    const bySlug = new Map<string, Card>()
    for (const card of cards) {
      // First wins: a reprint shares the slug and must not answer; see resolveNamesWith.
      if (!bySlug.has(card.meleeSlug)) bySlug.set(card.meleeSlug, card)
    }
    return bySlug
  }

  private async resolveNamesWith(names: string[], withAliases: boolean): Promise<Resolution> {
    const labels = [...new Set(names)].filter((name) => cardKey(name))
    const keys = [...new Set(labels.map((name) => cardKey(name)))]
    const nameKeys = [...new Set(labels.map((name) => cardNameKey(name)).filter(Boolean))]
    if (keys.length === 0) return { byKey: new Map(), routes: new Map() }

    // Expansions only: a decklist does not say which printing, so a promo would
    // pick one at random, and for a base its rarity, which sets the archetype.
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .where('mainSet', true)
      .where((query) => query.whereIn('key', keys).orWhereIn('nameKey', [...keys, ...nameKeys]))
      // Oldest expansion first, since every pass keeps the first row per key:
      // Icons 2027 reprints generic bases as Special, and a base's rarity decides
      // its archetype, so the reprint answering would move Mos Eisley out of Cunning.
      .orderBy('setSort', 'asc')
      .orderBy('id', 'asc')

    const cardsPerName = new Map<string, Set<string>>()
    for (const card of cards) {
      const keysUnderName = cardsPerName.get(card.nameKey) ?? new Set<string>()
      keysUnderName.add(card.key)
      cardsPerName.set(card.nameKey, keysUnderName)
    }

    const byKey = new Map<string, Card>()
    const routes = new Map<string, ResolutionRoute>()
    const answer = (key: string, card: Card, route: ResolutionRoute) => {
      byKey.set(key, card)
      routes.set(key, route)
    }

    for (const card of cards) {
      if (!byKey.has(card.key)) answer(card.key, card, 'exact')
    }

    // The bare name only where it reaches one card. Checked here, not later: a
    // label that is only a name has key == name key, so a later check missed it.
    for (const card of cards) {
      if (byKey.has(card.nameKey)) continue
      if ((cardsPerName.get(card.nameKey)?.size ?? 0) > 1) continue
      answer(card.nameKey, card, 'name')
    }

    for (const label of labels) {
      const key = cardKey(label)
      if (byKey.has(key)) continue
      const nameKey = cardNameKey(label)
      if (cardsPerName.get(nameKey)?.size !== 1) continue
      const card = byKey.get(nameKey)
      if (card) answer(key, card, 'name')
    }

    /*
     * Then the translations, for labels English could not place: French lists
     * translate the subtitle and often the name. Only where the key reaches one
     * card, since five languages invite collisions, and a wrong resolution
     * becomes a fact where an unresolved name at least shows on the audit page.
     */
    const missing = keys.filter((key) => !byKey.has(key))
    if (missing.length > 0) {
      const translated = await CardTranslation.query({ client: trx })
        .whereIn('key', missing)
        .preload('card')
      translated.sort(byFirstPrinting)

      // Counted in cards, not rows: a reprint is two rows of one card, and
      // counting rows refused `Ouvrir le Feu` (Open Fire in both SOR and TWI).
      const cardsPerKey = new Map<string, Set<string>>()
      for (const row of translated) {
        if (!row.card?.mainSet) continue
        const found = cardsPerKey.get(row.key!) ?? new Set<string>()
        found.add(row.card.key)
        cardsPerKey.set(row.key!, found)
      }

      for (const row of translated) {
        if (!row.card?.mainSet || byKey.has(row.key!)) continue
        if (cardsPerKey.get(row.key!)?.size !== 1) continue
        answer(row.key!, row.card, 'translated')
      }
    }

    // The translated name alone, only where it reaches one card: `Ahsoka Tano` is
    // a leader and a unit in every language.
    const stillMissing = keys.filter((key) => !byKey.has(key))
    if (stillMissing.length > 0) {
      const byName = await CardTranslation.query({ client: trx })
        .whereIn('nameKey', stillMissing)
        .preload('card')
      byName.sort(byFirstPrinting)

      const cardsPerNameKey = new Map<string, Set<string>>()
      for (const row of byName) {
        if (!row.card?.mainSet) continue
        const found = cardsPerNameKey.get(row.nameKey!) ?? new Set<string>()
        found.add(row.card.key)
        cardsPerNameKey.set(row.nameKey!, found)
      }

      for (const row of byName) {
        if (!row.card?.mainSet || byKey.has(row.nameKey!)) continue
        if (cardsPerNameKey.get(row.nameKey!)?.size !== 1) continue
        answer(row.nameKey!, row.card, 'translated-name')
      }
    }

    // Aliases last, so a hand-made answer beats every inferred one.
    if (withAliases) {
      const aliases = await CardNameAlias.query({ client: trx })
        .whereIn('key', keys)
        .preload('card')
      for (const alias of aliases) {
        if (alias.card) answer(alias.key, alias.card, 'alias')
      }
    }

    return { byKey, routes }
  }

  /**
   * Each alias's verdict: `redundant` if the automatic passes reach the same card
   * without it, `guess` if its key is only a name several cards share, otherwise
   * `needed`. Counted in words, since the identifying part is often a subtitle
   * in another language.
   */
  async aliasVerdicts(): Promise<AliasVerdict[]> {
    const trx = transactionService.getTransaction()

    const aliases = await CardNameAlias.query({ client: trx })
      .preload('card')
      .preload('user')
      .orderBy('key')

    if (aliases.length === 0) return []

    // Without aliases: what the automatic passes reach on their own.
    const { routes } = await this.resolveNames(
      aliases.map((alias) => alias.name || alias.key),
      { aliases: false }
    )

    const shared = await Card.query({ client: trx })
      .where('mainSet', true)
      .whereIn(
        'nameKey',
        aliases.map((alias) => alias.card?.nameKey ?? '')
      )
      .select('nameKey', 'key')

    const omonyms = new Map<string, Set<string>>()
    for (const card of shared) {
      const held = omonyms.get(card.nameKey) ?? new Set<string>()
      held.add(card.key)
      omonyms.set(card.nameKey, held)
    }

    const words = (value: string) => value.split(/\s+/).filter(Boolean).length

    return aliases.map((alias) => {
      const card = alias.card
      const nameKey = card?.nameKey ?? ''
      const identifies = words(alias.key) > words(nameKey)
      const verdict: AliasVerdict['verdict'] = routes.has(alias.key)
        ? 'redundant'
        : (omonyms.get(nameKey)?.size ?? 0) > 1 && !identifies
          ? 'guess'
          : 'needed'

      return {
        id: alias.id,
        key: alias.key,
        name: alias.name,
        verdict,
        card: card
          ? { id: card.id, name: card.name, subtitle: card.subtitle, set: card.set }
          : null,
        writtenBy: alias.user?.fullName ?? null,
        writtenAt: alias.createdAt?.toISO() ?? null,
      }
    })
  }

  /** A removed alias's name goes back to the unresolved page, to be decided again. */
  async removeAliases(ids: number[]): Promise<number> {
    if (ids.length === 0) return 0

    const trx = transactionService.getTransaction()
    // Counted first: delete() returns an array on Postgres and a number elsewhere,
    // and casting it reported success for ids that never existed.
    const doomed = await CardNameAlias.query({ client: trx }).whereIn('id', ids).select('id')
    if (doomed.length === 0) return 0

    await CardNameAlias.query({ client: trx })
      .whereIn(
        'id',
        doomed.map((alias) => alias.id)
      )
      .delete()

    return doomed.length
  }

  /** Names resolved against the catalog, keyed by `cardKey(name)`; misses are absent. */
  async resolveByName(names: string[]): Promise<Map<string, Card>> {
    const resolution = await this.resolveNames(names)
    return resolution.byKey
  }

  /**
   * The resolution with the pass that answered each name, for measuring the
   * archive; `aliases: false` shows what the aliases hold up without deleting them.
   */
  resolveNames(names: string[], options: { aliases?: boolean } = {}) {
    return this.resolveNamesWith(names, options.aliases !== false)
  }

  /**
   * One slot of one list answered by hand, for names no alias should hold
   * (`Coupe` in a French sideboard). `manual` makes it survive the reread, which
   * rebuilds an entry's slots; see DecklistAuditManager.apply.
   */
  async assignSlot(entryId: number, name: string, cardId: number | null) {
    const trx = transactionService.getTransaction()

    if (cardId !== null) {
      const card = await Card.find(cardId, { client: trx })
      if (!card) throw new Exception('No such card', { status: 422, code: 'E_UNKNOWN_CARD' })
    }

    const slots = await DeckCard.query({ client: trx })
      .where('entryId', entryId)
      .where('name', name)

    if (slots.length === 0) {
      throw new Exception('No such slot in that list', { status: 404, code: 'E_UNKNOWN_SLOT' })
    }

    for (const slot of slots) {
      slot.cardId = cardId
      // Cleared on unassign, so the reread resolves the slot again.
      slot.manual = cardId !== null
      await slot.useTransaction(trx).save()
    }

    return { slots: slots.length }
  }

  /**
   * Answers a name by hand: the alias resolves future imports, and the relink
   * below fixes the rows already stored.
   */
  async alias(name: string, cardId: number, userId: number | null) {
    const trx = transactionService.getTransaction()
    const key = cardKey(name)
    if (!key) {
      throw new Exception('That name cannot be resolved', { status: 422, code: 'E_UNUSABLE_NAME' })
    }

    const card = await Card.find(cardId, { client: trx })
    if (!card) throw new Exception('No such card', { status: 422, code: 'E_UNKNOWN_CARD' })

    /*
     * An alias answers for ever, so it must say more than a name several cards
     * share (`millenium falcon` would always pick one of five). Counted in words,
     * since the identifying part is often a subtitle in another language. Such
     * names are better read off melee's decklist page; see meleeSlug.
     */
    const words = (value: string) => value.split(/\s+/).filter(Boolean).length
    if (words(key) <= words(card.nameKey)) {
      const omonyms = await Card.query({ client: trx })
        .where('mainSet', true)
        .where('nameKey', card.nameKey)
        .distinct('key')

      if (omonyms.length > 1) {
        throw new Exception(
          `"${card.name}" names ${omonyms.length} different cards, and this alias says no more ` +
            `than the name - so it would answer the same one every time. Include the subtitle, ` +
            `in whatever language the list writes it.`,
          { status: 422, code: 'E_AMBIGUOUS_ALIAS' }
        )
      }
    }

    await CardNameAlias.updateOrCreate(
      { key },
      { key, name: name.trim(), cardId: card.id, userId },
      { client: trx }
    )

    // Every stored spelling that normalises to this key, not only the one
    // submitted, or the others stay on the unresolved page.
    const pending = await trx.rawQuery(
      `select distinct name from deck_cards where card_id is null
       union
       select distinct leader_name from entries where leader_card_id is null
       union
       select distinct base_name from entries where base_card_id is null`
    )

    const names = (pending.rows as { name: string | null }[])
      .map((row) => row.name)
      .filter((row): row is string => Boolean(row) && cardKey(row!) === key)

    let deckCards = 0
    let leaders = 0
    let bases = 0
    for (const pendingName of names) {
      const slots = await trx.rawQuery(
        `update deck_cards set card_id = :id where card_id is null and name = :name`,
        { id: card.id, name: pendingName }
      )
      const leader = await trx.rawQuery(
        `update entries set leader_card_id = :id where leader_card_id is null and leader_name = :name`,
        { id: card.id, name: pendingName }
      )
      const base = await trx.rawQuery(
        `update entries set base_card_id = :id where base_card_id is null and base_name = :name`,
        { id: card.id, name: pendingName }
      )
      deckCards += slots.rowCount ?? 0
      leaders += leader.rowCount ?? 0
      bases += base.rowCount ?? 0
    }

    return {
      card: { id: card.id, name: card.name, subtitle: card.subtitle },
      deckCards,
      leaders,
      bases,
    }
  }

  /**
   * Every printing of one card as something to own, keyed by row id; pricesFor
   * answers the same for money, keyed by the shop's name for a finish.
   */
  async printingsOf(cardId: number | string): Promise<CardPrintingOption[]> {
    const trx = transactionService.getTransaction()
    const variants = await CardVariant.query({ client: trx })
      .where('cardId', Number(cardId))
      // Expansion printings first: the plain copy is what most people want.
      .orderBy('setSort', 'asc')
      .orderBy('variantType', 'asc')
      .orderBy('number', 'asc')

    return variants.map((variant) => ({
      id: variant.id,
      variantType: variant.variantType,
      set: variant.set,
      setName: variant.setName,
      number: variant.number,
      rarity: variant.rarity,
      frontArt: variant.frontArt,
      backArt: variant.backArt,
    }))
  }

  /**
   * The cards either side of this one in its set, in collector order, among those
   * that have the version being viewed. Tokens go last: they share numbers with
   * the cards.
   */
  async neighbours(cardId: number | string, version: string): Promise<CardNeighbours> {
    const trx = transactionService.getTransaction()
    const translated = !localeService.isBase()
    const order = `(c.type ilike '%token%'), lpad(c.number, 5, '0'), c.id`

    const rows = await trx.rawQuery<{
      rows: {
        id: number
        name: string
        subtitle: string | null
        set: string
        number: string
        pos: string
        total: string
        here: boolean
      }[]
    }>(
      `with me as (select id, set from cards where id = ?),
       walk as (
         select c.id, ${translated ? 'coalesce(t.name, c.name)' : 'c.name'} as name,
                ${translated ? 'coalesce(t.subtitle, c.subtitle)' : 'c.subtitle'} as subtitle,
                c.set, c.number,
                row_number() over (order by ${order}) as pos,
                count(*) over () as total
         from cards c
         join me on me.set = c.set
         ${translated ? 'left join card_translations t on t.card_id = c.id and t.locale = ?' : ''}
         where c.id = me.id or exists (
           select 1 from card_variants v where v.card_id = c.id and ${printingFamilySql('v')} = ?
         )
       )
       select walk.*, walk.id = me.id as here from walk, me
       where walk.pos between
         (select pos from walk, me where walk.id = me.id) - 1 and
         (select pos from walk, me where walk.id = me.id) + 1
       order by walk.pos`,
      translated ? [Number(cardId), localeService.get(), version] : [Number(cardId), version]
    )

    const here = rows.rows.findIndex((row) => row.here)
    if (here === -1) throw new Exception('Card not found', { status: 404 })

    const neighbour = (row: (typeof rows.rows)[number] | undefined): CardNeighbour | null =>
      row
        ? { id: row.id, name: row.name, subtitle: row.subtitle, set: row.set, number: row.number }
        : null

    return {
      previous: neighbour(rows.rows[here - 1]),
      next: neighbour(rows.rows[here + 1]),
      position: Number(rows.rows[here].pos),
      total: Number(rows.rows[here].total),
    }
  }

  /**
   * Fetched once by the frontend instead of a request per card. A name is not
   * unique (Ahsoka Tano is a Leader and a Unit), so every type a key reaches is
   * emitted and the caller picks one; the first match would draw the unit where
   * the leader belongs.
   */
  async artIndex(): Promise<CardArtEntry[]> {
    // Expansions only: keyed by name, a promo would answer for the card it reprints.
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .where('mainSet', true)
      .select('id', 'set', 'number', 'key', 'nameKey', 'type', 'frontArt', 'backArt')
      // The first printing draws the card, as it answers for it; see resolveNamesWith.
      .orderBy('setSort', 'asc')
      .orderBy('id', 'asc')

    // Translated art replaces the English, but the type stays English: the client
    // looks cards up by `Leader` or `Base`.
    if (!localeService.isBase()) {
      const translations = await CardTranslation.query({ client: trx })
        .where('locale', localeService.get())
        .whereIn(
          'cardId',
          cards.map((card) => card.id)
        )
        .select('cardId', 'frontArt', 'backArt')

      const byCard = new Map(translations.map((row) => [row.cardId, row]))
      for (const card of cards) {
        const translation = byCard.get(card.id)
        if (!translation) continue
        card.frontArt = translation.frontArt ?? card.frontArt
        card.backArt = translation.backArt ?? card.backArt
      }
    }

    // A bare name is emitted only where it reaches one card (two leaders are
    // Chancellor Palpatine); reprints share the full key, so they do not collide.
    const cardsPerName = new Map<string, Set<string>>()
    for (const card of cards) {
      const slot = `${card.nameKey}|${card.type}`
      const keys = cardsPerName.get(slot) ?? new Set<string>()
      keys.add(card.key)
      cardsPerName.set(slot, keys)
    }

    const seen = new Set<string>()
    const entries: CardArtEntry[] = []
    for (const card of cards) {
      for (const key of [card.key, card.nameKey]) {
        const dedupe = `${key}|${card.type}`
        if (!key || seen.has(dedupe)) continue
        if (key === card.nameKey && (cardsPerName.get(dedupe)?.size ?? 0) > 1) continue
        seen.add(dedupe)
        entries.push({ k: key, f: card.frontArt, b: card.backArt, t: card.type })
      }
    }

    // Aspect buckets ("Vigilance", "Command Force") get no entry: they name no
    // card, and a stand-in common base made readers think the deck played it.
    return entries
  }
}
