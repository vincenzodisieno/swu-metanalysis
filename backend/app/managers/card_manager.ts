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
import { PRICE_SOURCES, headlinePrice, onEachMarket, type PriceSource } from '#constants/prices'
import {
  officialDetails,
  officialPrintings,
  officialSets,
  type OfficialDetail,
  type OfficialPrinting,
  type OfficialSet,
} from '#services/official_catalog'
import {
  isMainSet,
  borrowedByExpansionSql,
  coloursOf,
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
  type Aspect,
} from '#constants/star_wars'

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

/**
 * An upgrade's figures are what it adds to a unit, kept apart from a unit's own. Two
 * things the feed does not say are left as the catalog has them: the bonus of a pilot,
 * which has both pairs, and whether a bonus of 0/0 is printed on the card or missing.
 */
function statsOf(card: OfficialPrinting) {
  if (!card.type?.endsWith('Upgrade')) return { power: card.power, hp: card.hp }

  const own = { power: null, hp: null }
  if (!card.power && !card.hp) return own
  return { ...own, upgradePower: card.power, upgradeHp: card.hp }
}

/**
 * The feed gives these in no order, and once in a while forgets one that the card has.
 * The catalog holds them as printed, so they change only when something is really added
 * or taken away, and are never emptied.
 */
function listsOf(card: OfficialPrinting, known: Card | undefined) {
  return {
    aspects: sameOrNew(card.aspects, known?.aspects),
    arenas: sameOrNew(card.arenas, known?.arenas),
    traits: sameOrNew(card.traits, known?.traits),
    keywords: sameOrNew(card.keywords, known?.keywords),
  }
}

function sameOrNew(published: string[], known: string[] | null | undefined): string[] {
  if (!known || known.length === 0) return published
  if (published.length === 0) return known
  const isSame =
    published.length === known.length && known.every((name) => published.includes(name))
  return isSame ? known : published
}

export type SwuSetInfo = {
  /** The publisher's own id of the set, which its cards are asked for by. */
  id: string
  code: string
  name: string
  /** The expansion a weekly-play set belongs to, where it is filed apart. */
  parentSet: string | null
  mainSet: boolean
  /** Release order; see sortValues. */
  sortValue: number
}

export type CardPriceSeries = {
  /** The `card_variants` row, which is what a collection counts. */
  printingId: number
  variant: string
  frontArt: string | null
  backArt: string | null
  /** The set and number this printing carries, which differ from the card's. */
  set: string
  number: string
  markets: Record<PriceSource, MarketPrice>
}

/** One printing on one market, in that market's currency. */
export type MarketPrice = {
  amount: number | null
  /** The cheapest copy on sale. */
  low: number | null
  /** Cardmarket's own two figures, null on TCGplayer. */
  trend: number | null
  avg30: number | null
  day: string | null
  days: string[]
  prices: (number | null)[]
}

type PrintingQuote = {
  id: number
  variant: string
  frontArt: string | null
  backArt: string | null
  set: string
  number: string
  source: PriceSource
  /** The name its price and its history are filed under; see priceVariantSql. */
  priceVariant: string
  market: number | null
  low: number | null
  mid: number | null
  trend: number | null
  avg30: number | null
  day: string | null
}

type PricePoint = { day: string; price: number | null }

const historyKey = (source: PriceSource, variant: string) => `${source}|${variant}`

function marketPrice(quote: PrintingQuote, history: PricePoint[]): MarketPrice {
  return {
    amount: headlinePrice(quote),
    low: quote.low,
    trend: quote.trend,
    avg30: quote.avg30,
    day: quote.day,
    days: history.map((point) => point.day),
    prices: history.map((point) => point.price),
  }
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
  /** A leader's colours, under its full name only: see coloursOf. */
  c?: Aspect[]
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
    const sets = await officialSets()
    const sortValues = await this.sortValues(sets)

    return sets
      .map(({ id, code, name }) => {
        const parent = code.endsWith('P') ? code.slice(0, -1) : null

        return {
          id,
          code,
          name,
          // Weekly play has its own `<set>P` code from Jump to Lightspeed on. Only
          // codes naming a real expansion are paired, not any promo ending in P.
          parentSet: parent && isMainSet(parent) ? parent : null,
          mainSet: isMainSet(code),
          sortValue: sortValues.get(code)!,
        }
      })
      .sort((a, b) => a.sortValue - b.sortValue)
  }

  /**
   * Where each set stands in release order. The publisher used to number them and no
   * longer does: a set already in the catalog keeps its number, and a new one goes
   * after every other, the earliest released first.
   */
  private async sortValues(sets: OfficialSet[]): Promise<Map<string, number>> {
    const known = await transactionService
      .getTransaction()
      .rawQuery(`select set, max(set_sort) as sort from card_variants group by set`)

    const values = new Map<string, number>()
    for (const row of known.rows as { set: string; sort: number | null }[]) {
      if (row.sort !== null) values.set(row.set, row.sort)
    }

    let last = Math.max(0, ...values.values())
    const unknown = sets.filter((set) => !values.has(set.code))
    unknown.sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'))
    for (const set of unknown) {
      last += 1
      values.set(set.code, last)
    }
    return values
  }

  /**
   * One set in one language, laid over the imported cards. Joined on `cardUid`,
   * which is stable across languages, where a title is not unique enough. A card
   * with no row in the language falls back to English.
   */
  async importSetTranslations(set: SwuSetInfo, locale: CardLocale): Promise<number> {
    if (locale === CARD_BASE_LOCALE) return 0

    const trx = transactionService.getTransaction()
    const existing = await Card.query({ client: trx })
      .where('set', set.code)
      .select('id', 'cardUid')
    const printings = await this.translatedPrintings(set, locale)

    const byUid = new Map(existing.map((card) => [card.cardUid, card.id]))

    const rows = unique(printings, (card) => card.cardUid)
      .filter((card) => byUid.has(card.cardUid))
      .map((card) => ({
        cardId: byUid.get(card.cardUid)!,
        locale,
        subtitle: card.subtitle,
        // Names are translated too: Admiral Ackbar is Almirante Ackbar in Spanish.
        name: card.title,
        // Decklists in this language write the card with and without the subtitle.
        key: cardKey(card.title, card.subtitle || undefined),
        nameKey: cardKey(card.title),
        // No melee slug: melee builds it from the English name, and
        // card_translations has no column for it (writing one broke the import).
        type: card.type,
        traits: card.traits,
        arenas: card.arenas,
        keywords: card.keywords,
        text: card.text,
        deployBox: card.deployBox,
        epicAction: card.epicAction,
        rarity: card.rarity,
        setName: card.setName,
        frontArt: card.frontArt,
        backArt: card.backArt,
      }))

    if (rows.length > 0) {
      await CardTranslation.updateOrCreateMany(['cardId', 'locale'], rows, { client: trx })
    }

    return rows.length
  }

  /**
   * One printing per card is enough to keep a language up to date. The whole set is read
   * only when a card of it has no translation yet and is not among those: a reprint or a
   * promo, for which the publisher shows the printing of another set.
   */
  private async translatedPrintings(
    set: SwuSetInfo,
    locale: CardLocale
  ): Promise<OfficialPrinting[]> {
    const shown = await officialPrintings(set.id, locale, { onePerCard: true })
    const answered = new Set(shown.map((printing) => printing.cardUid))

    const untranslated = await Card.query({ client: transactionService.getTransaction() })
      .where('set', set.code)
      .whereDoesntHave('translations', (query) => query.where('locale', locale))
      .select('cardUid')

    const missing = untranslated.some((card) => !answered.has(card.cardUid!))
    return missing ? officialPrintings(set.id, locale) : shown
  }

  /**
   * One expansion's cards and printings. A printing of another set's card (every
   * promo) may come before that card is imported, so it is returned as `deferred`
   * for the job to flush once every set is in.
   */
  async importSet(
    set: SwuSetInfo
  ): Promise<{ imported: number; skipped: number; cards: string[]; deferred: VariantRow[] }> {
    const published = await officialPrintings(set.id, CARD_BASE_LOCALE)
    const printings = published.filter((printing) => printing.frontArt !== null)
    const owners = await this.ownersOf(printings)

    const own = unique(
      printings.filter((printing) => owners.get(printing.cardUid) === printing.cardUid),
      (printing) => printing.cardUid
    )
    const known = await this.knownCards(own.map((printing) => printing.cardUid))
    const details = await this.missingDetails(own, known)

    const cards = own.map((card) => ({
      cardUid: card.cardUid,
      variantOfUid: null,
      set: set.code,
      number: card.number,
      name: card.title,
      subtitle: card.subtitle,
      key: cardKey(card.title, card.subtitle || undefined),
      nameKey: cardKey(card.title),
      meleeSlug: meleeSlug(card.title, card.subtitle),
      type: card.type ?? 'Unknown',
      cost: card.cost ?? known.get(card.cardUid)?.cost ?? null,
      ...statsOf(card),
      rarity: card.rarity,
      text: card.text,
      deployBox: card.deployBox,
      epicAction: card.epicAction,
      ...listsOf(card, known.get(card.cardUid)),
      isUnique: card.isUnique,
      frontArt: card.frontArt!,
      backArt: card.backArt ?? known.get(card.cardUid)?.backArt ?? null,
      mainSet: set.mainSet,
      setName: set.name,
      parentSet: set.parentSet,
      setSort: set.sortValue,
      variantType: card.variantType,
      ...details.get(card.cardUid),
    }))

    const trx = transactionService.getTransaction()
    if (cards.length > 0) await Card.updateOrCreateMany(['cardUid'], cards, { client: trx })

    const variants: VariantRow[] = printings.map((printing) => ({
      cardUid: printing.cardUid,
      baseUid: owners.get(printing.cardUid)!,
      set: set.code,
      setName: set.name,
      setSort: set.sortValue,
      number: printing.number,
      variantType: printing.variantType,
      frontArt: printing.frontArt!,
      backArt: printing.backArt,
      rarity: printing.rarity,
    }))

    const written = await this.importVariants(variants)

    return {
      imported: cards.length,
      skipped: published.length - printings.length,
      cards: cards.map(
        (row) => `${row.number} ${row.name}${row.subtitle ? ` | ${row.subtitle}` : ''}`
      ),
      deferred: variants.filter((row) => !written.has(row.cardUid)),
    }
  }

  /**
   * Which card each printing belongs to. One already in the catalog stays where it is:
   * collections, decks and prices hang off that choice. A new plain printing is a card of
   * its own, and a new hyperspace or prize belongs to the plain one of its set, or to the
   * printing that stands for the card when its set has none, as with every promo.
   */
  private async ownersOf(printings: OfficialPrinting[]): Promise<Map<string, string>> {
    const owners = await this.knownOwners(printings.map((printing) => printing.cardUid))
    const cards = await this.knownCards(printings.flatMap((printing) => printing.mainUids))

    const plainInSet = new Map<string, string>()
    for (const printing of printings) {
      if (printing.isPlain && !plainInSet.has(printing.gameId)) {
        plainInSet.set(printing.gameId, printing.cardUid)
      }
    }

    for (const printing of printings) {
      if (owners.has(printing.cardUid)) continue
      if (printing.isPlain) {
        owners.set(printing.cardUid, printing.cardUid)
        continue
      }
      const elsewhere = printing.mainUids.find((uid) => cards.has(uid)) ?? printing.mainUids[0]
      owners.set(printing.cardUid, plainInSet.get(printing.gameId) ?? elsewhere)
    }
    return owners
  }

  private async knownCards(uids: string[]): Promise<Map<string, Card>> {
    const cards = await Card.query({ client: transactionService.getTransaction() }).whereIn(
      'cardUid',
      uids
    )
    return new Map(cards.map((card) => [card.cardUid!, card]))
  }

  private async knownOwners(uids: string[]): Promise<Map<string, string>> {
    const known = await transactionService.getTransaction().rawQuery(
      `select v.card_uid as printing, c.card_uid as owner
       from card_variants v
       join cards c on c.id = v.card_id
       where v.card_uid = any(:uids)`,
      { uids }
    )
    const owners = new Map<string, string>()
    for (const row of known.rows as { printing: string; owner: string }[]) {
      owners.set(row.printing, row.owner)
    }
    return owners
  }

  /**
   * The artist and the rulings, which the feed gives one card at a time. Asked only for
   * the cards that lack them: for the whole catalog it would be thousands of requests a
   * night, to read again what does not change.
   */
  private async missingDetails(
    printings: OfficialPrinting[],
    known: Map<string, Card>
  ): Promise<Map<string, OfficialDetail>> {
    const incomplete = printings.filter((printing) => {
      const card = known.get(printing.cardUid)
      return !card || !card.artist || (!card.rules && printing.hasRulings)
    })

    const answers = await officialDetails(incomplete.map((printing) => printing.id))

    const details = new Map<string, OfficialDetail>()
    for (const printing of incomplete) {
      const answer = answers.get(printing.id)
      const card = known.get(printing.cardUid)
      details.set(printing.cardUid, {
        artist: answer?.artist ?? card?.artist ?? null,
        rules: answer?.rules ?? card?.rules ?? null,
      })
    }
    return details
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
   * Current price and daily history on each market, for the finishes of one version;
   * other versions are their own grid entries, priced when opened.
   */
  async pricesFor(cardId: number | string, printing?: string | null): Promise<CardPrices> {
    const id = Number(cardId)
    const quotes = await this.quotesOf(id, printing ? printingFamily(printing) : null)
    const history = await this.priceHistoryOf(id)

    const byPrinting = new Map<number, PrintingQuote[]>()
    for (const quote of quotes) {
      byPrinting.set(quote.id, [...(byPrinting.get(quote.id) ?? []), quote])
    }

    const variants: CardPriceSeries[] = []
    for (const ofPrinting of byPrinting.values()) {
      const [{ id: printingId, variant, frontArt, backArt, set, number }] = ofPrinting
      variants.push({
        printingId,
        variant,
        frontArt,
        backArt,
        set,
        number,
        markets: onEachMarket((source) => {
          const quote = ofPrinting.find((row) => row.source === source)!
          return marketPrice(quote, history.get(historyKey(source, quote.priceVariant)) ?? [])
        }),
      })
    }

    // The plain printing first; see PRINTING_FAMILIES.
    return { variants: variants.sort((a, b) => printingRank(a.variant) - printingRank(b.variant)) }
  }

  /**
   * Every printing of a version on every market. The printings lead and the prices follow, so
   * one nobody quotes still shows. The join goes through the card because a price is filed
   * under the shop's name for the finish; see priceVariantSql.
   */
  private async quotesOf(id: number, family: string | null): Promise<PrintingQuote[]> {
    const priceVariant = priceVariantSql('c', 'v', 'market')
    const result = await transactionService.getTransaction().rawQuery(
      `select v.id, v.variant_type as variant, v.front_art as "frontArt", v.back_art as "backArt",
              v.set, v.number, market.source, ${priceVariant} as "priceVariant",
              p.market, p.low, p.mid, p.trend, p.avg30,
              to_char(p.fetched_at, 'YYYY-MM-DD') as day
       from card_variants v
       join cards c on c.id = v.card_id
       cross join unnest(:sources::text[]) as market(source)
       left join card_prices p on p.card_id = v.card_id and p.source = market.source
         and p.variant = ${priceVariant}
       where v.card_id = :id
         and (:family = '' or ${printingFamilySql('v')} = :family)
       -- Two printings of one rank, a promo reprinted in a later promo set, in
       -- the order they came out rather than in whatever order they come back.
       order by v.set_sort nulls last, lpad(v.number, 4, '0')`,
      // '' rather than null: a bound null would need a cast on both sides to compare.
      { id, family: family ?? '', sources: [...PRICE_SOURCES] }
    )
    return result.rows as PrintingQuote[]
  }

  private async priceHistoryOf(id: number): Promise<Map<string, PricePoint[]>> {
    const result = await transactionService.getTransaction().rawQuery(
      `select source, variant, to_char(day, 'YYYY-MM-DD') as day, coalesce(market, low) as price
       from card_price_points where card_id = :id order by day`,
      { id }
    )

    const history = new Map<string, PricePoint[]>()
    for (const row of result.rows as (PricePoint & { source: PriceSource; variant: string })[]) {
      const key = historyKey(row.source, row.variant)
      history.set(key, [...(history.get(key) ?? []), { day: row.day, price: row.price }])
    }
    return history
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
      .select('id', 'set', 'number', 'key', 'nameKey', 'type', 'aspects', 'frontArt', 'backArt')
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
        const entry: CardArtEntry = { k: key, f: card.frontArt, b: card.backArt, t: card.type }
        if (card.type === 'Leader' && key === card.key) entry.c = coloursOf(card.aspects)
        entries.push(entry)
      }
    }

    // Aspect buckets ("Vigilance", "Command Force") get no entry: they name no
    // card, and a stand-in common base made readers think the deck played it.
    return entries
  }
}
