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
 * The publisher's own card database, which is what the official card search
 * runs on.
 *
 * swu-db came first and is easier to read, but it files each printing under a
 * set code of its own, states no relation between them, and carries typos that
 * cost cards their price - and it is missing whole runs, the Twilight store
 * showdown among them. This one is the record the game is published from.
 */
const OFFICIAL_API = 'https://admin.starwarsunlimited.com/api'

/** swudb.com's own JSON endpoints, the ones its set and card pages call. */
const SWUDB_API = 'https://swudb.com/api/card'
/** Where swudb serves the images its `frontImagePath` names. */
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

/** How many rows a page asks for; the feed answers with everything populated. */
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
  /* What the card does, and the two boxes that are not the main text: a
     leader's deploy line and its epic action are printed apart from it on the
     card and read apart from it. `rules` is the publisher's rulings and errata,
     which belong to the card and not to a printing. */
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
 * Printings the publisher numbers as a kind it never named.
 *
 * The two digits after the set in a serial code are the printing's kind, and
 * each kind is a row in the publisher's list of variant types - `p26870070` is
 * `87`, RQ Prize Wall. The regional qualifier event pack has its digits, `88`,
 * on the same pattern as SQ's `78` and GC's `98`, but no row: those cards come
 * back with no variant at all, and read as `Standard` they were filed as plain
 * cards of the year set instead of under the regional.
 */
const UNLISTED_VARIANTS: Record<string, string> = {
  '88': 'RQ Event Pack',
}

/**
 * The same gap in an expansion, whose serial code leads with the set's own
 * number instead of its code: `06361125` is set 06, kind 36. The Carbonite
 * edition of Secrets of Power prints its serialized prestige again in rose gold
 * (36) and gold (37), under the serialized one's own number, and both come back
 * with no variant type - read as `Standard` they were filed among the card's
 * plain printings, where nobody looking for a prestige would find them.
 */
const UNLISTED_EXPANSION_VARIANTS: Record<string, string> = {
  '36': 'Serialized Prestige Rose Gold',
  '37': 'Serialized Prestige Gold',
}

/**
 * What kind of printing this is, in the publisher's own words.
 *
 * A printing is occasionally two things at once - a foil weekly play - and
 * both names are kept, joined, rather than one being picked: the pair is what
 * distinguishes it from the plain weekly play beside it.
 *
 * The serial code is read against the card's own set for the promo sets, and
 * by its number for the expansions, which spell theirs another way -
 * `06361125`.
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
 * First row wins, by key.
 *
 * An upsert cannot take the same key twice in one batch - it inserts both and
 * the unique index rejects the pair - so a feed that repeats a row across
 * pages would fail the whole expansion.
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

/** A printing waiting to be attached to the card it belongs to. */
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

/**
 * The card image, at the size the catalog draws it.
 *
 * `card` is the publisher's own 300px rendition, which is what their card
 * search shows; the full-size original is several times the weight for a
 * thumbnail nobody zooms.
 */
const artUrl = (art?: OfficialArt): string | null => {
  const attributes = art?.data?.attributes
  if (!attributes) return null
  return attributes.formats?.card?.url ?? attributes.url ?? null
}

/**
 * Every page of one collection, followed to the end.
 *
 * The feed ignores a field selection and answers with every relation
 * populated, so a page is heavy - about fifty kilobytes a card - and the only
 * way to keep the memory flat is to take it a page at a time.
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
      // A stable order, or paging drifts: without one the feed is free to
      // answer two pages from different orderings, which returns some rows
      // twice and skips others.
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
 * The catalog's set filter, which takes an expansion and means it and its own.
 *
 * A weekly-play promo is not a set anyone browses on purpose - it is twenty
 * cards of the expansion it was printed alongside - so asking for Spark of
 * Rebellion answers with Spark of Rebellion and then its promos, rather than
 * making the reader find them under a tab of their own. `parent_set` is
 * swu-db's own answer to which expansion a promo belongs to.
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
 * What the catalog lists: one row per version of a card, not one per card.
 *
 * The grid used to read `cards`, which holds one row per card the game
 * publishes - so a prestige run, a showcase and four store showdown tiers all
 * hid behind the plain printing and were reachable only by opening it. This
 * joins the printings back in and keeps one of each version, which is the
 * entry a reader browses; the finishes of that version stay behind it, quoted
 * on the detail. See PRINTING_FAMILIES.
 *
 * Aliased `cards` so every expression that reads the catalog - the headings,
 * the tab filter, the ordering - goes on saying `cards.number` and means the
 * printing's number rather than the card's.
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
 * Which part of the binder a tile sits in, the way a set is printed: leaders,
 * bases, then the cards by their first aspect, then the special versions.
 * A promo set's own headings win, since they are what its tiles are grouped by.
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

/** Money, to the cent. */
const round2 = (value: number) => Number(value.toFixed(2))

/** swu-db sends these as strings on some cards and numbers on others. */
function asNumber(value: number | string | null | undefined): number | null {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** A set as swu-db publishes it, plus whether we treat it as an expansion. */
export type SwuSetInfo = {
  code: string
  name: string
  /** The expansion a weekly-play set belongs to, where it is filed apart. */
  parentSet: string | null
  mainSet: boolean
  /** The publisher's own ordering, which is release order. */
  sortValue: number | null
}

/**
 * What one printing costs now and what it has cost.
 *
 * The history is the same table the card-usage page plots, kept apart from the
 * current price for the reason the two tables are apart: one answers "what does
 * this cost", the other "which way is it going".
 */
export type CardPriceSeries = {
  /** The `card_variants` row, which is what a collection counts. */
  printingId: number
  variant: string
  /** This printing's own art, so the reader sees what they are pricing. */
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
 * The finishes one version of a card was printed in, priced or not.
 *
 * Which of them exist is itself an answer - a promo has no hyperspace art, and
 * an expansion since Jump to Lightspeed no longer carries a foil quote on its
 * plain printing - so a finish with no quote is sent with a null rather than
 * dropped. Ordered as PRINTING_FAMILIES lists them.
 */
export type CardPrices = { variants: CardPriceSeries[] }

/** One printing, as something to be owned rather than priced; see printingsOf. */
/** A card either side of another in its set; see CardManager.neighbours. */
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

/** One deck a name went unresolved in, as evidence rather than as a list. */
export type UnresolvedDeck = {
  entryId: number
  player: string | null
  tournamentId: number
  tournament: string
  date: string | null
}

export type UnresolvedName = {
  name: string
  /** Where the name sits: a decklist slot, or the standing's leader or base. */
  slot: 'deck' | 'leader' | 'base'
  entries: number
  tournaments: number
  lastSeen: string | null
  decks: UnresolvedDeck[]
}

/** How many decks are carried as evidence per name; see unresolvedNames. */
const UNRESOLVED_DECK_SAMPLE = 8

/**
 * Every unresolved name in one shape, whichever field it was scraped into.
 *
 * `Unknown` is left out on purpose: it is what the importer writes when the
 * standings gave no deck at all, so it is not a name that failed to resolve -
 * it is the absence of one, and it would head this list forever.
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

/** One set as the catalog's filter needs it. */
export type CatalogSet = {
  code: string
  name: string | null
  mainSet: boolean
  /** The publisher's own ordering; see catalogSets. */
  sortValue: number | null
  cards: number
}

export type CardArtEntry = {
  /** Normalised lookup key, see #constants/cards. */
  k: string
  /**
   * The picture itself, rather than the set and number to build it from.
   *
   * The publisher serves its art from a content store with hashed file names,
   * so there is no address to derive - and deriving one was what broke every
   * image in the catalog the day the source changed.
   */
  f: string
  /** Deployed side of a leader, where it has one. */
  b: string | null
  /** Leader, Base, Unit, Event, Upgrade. */
  t: string
}

/**
 * Which pass answered a name, in the order they are tried.
 *
 * `exact`            the catalog spells it the same way
 * `name`             the name alone, and only where it reaches one card
 * `translated`       another language's spelling of name and subtitle
 * `translated-name`  another language's spelling of the name alone
 * `alias`            somebody looked at it and said what it is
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

/** One hand-written alias, and whether it is still earning its place. */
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
   * The signed-in reader, handed over by the controller from the session.
   *
   * A setter rather than a list parameter so no request field can ever reach
   * it: a user id in the query string is a request to read somebody else's
   * collection.
   */
  forOwner(userId: number | null | undefined): this {
    this.owner = userId ?? null
    return this
  }

  /**
   * Where each part of a catalog view starts: the leaders, the bases, each
   * aspect's cards, the showcases, the prestiges - as offsets into the view,
   * in the view's own order and under its own filters.
   *
   * What the side rail jumps by. The grid loads sixty cards at a time, so the
   * page cannot know where the prestiges begin until it has scrolled to them;
   * this answers before, and the page loads up to the offset and lands there.
   * Read lean, a page of five hundred at a time, and capped: a view of the
   * whole catalog has no parts worth a rail.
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
   * Overwrites what the reader's language has an answer for, in place.
   *
   * Field by field, for the reason in serializeCard: a set is translated a card
   * at a time and a card a field at a time, so a row that exists can still be
   * missing its subtitle.
   *
   * `name` and `type` are never touched. The name is a proper noun and the same
   * everywhere; the type is what the catalog is filtered, grouped and sectioned
   * by, and a translated key matches nothing.
   */
  private localise(cards: Card[]): Card[] {
    if (localeService.isBase()) return cards

    for (const card of cards) {
      const translation = card.translations?.[0]
      if (!translation) continue

      // Words about the card, which every printing of it shares.
      card.subtitle = translation.subtitle ?? card.subtitle
      card.setName = translation.setName ?? card.setName
      if (translation.traits?.length) card.traits = translation.traits
      if (translation.arenas?.length) card.arenas = translation.arenas
      if (translation.keywords?.length) card.keywords = translation.keywords

      // What the card says. A set is translated some weeks after it is
      // released, so a card with no text in this language keeps the English -
      // an empty rules box reads as a card that does nothing.
      card.text = translation.text ?? card.text
      card.deployBox = translation.deployBox ?? card.deployBox
      card.epicAction = translation.epicAction ?? card.epicAction

      /*
       * The picture belongs to the printing, not to the card.
       *
       * A catalog row is one printing - Prestige, Showcase, Hyperspace - and
       * carries its own art, its own collector number and its own rarity.
       * Overwriting the art with the translation's put the plain picture on
       * every special printing, so a whole tab of Prestige cards looked like
       * ordinary ones. The rarity is left alone for the same reason: it is the
       * printing's, and the card's would be a different card's answer.
       *
       * `anchor` is the row that *is* the version the card row describes, which
       * is the one the translation's art actually shows.
       */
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

    // The reader's language, laid over the catalog after the rows are read; see
    // localise(). Preloaded rather than joined because the list already reads
    // from a subquery of its own, and a second join into it would have to be
    // written inside that raw SQL.
    if (!localeService.isBase() && !this.lean) {
      query.preload('translations', (translations) =>
        translations.where('locale', localeService.get())
      )
    }

    if (context === 'list') {
      query
        // One row per version rather than per card; see catalogSource.
        .from(db.raw(catalogSource()) as never)
        // The heading each card sits under, resolved in SQL so the same
        // expression can order by it; see cardSectionSql.
        .select('cards.*')
        .select(db.raw(`${cardSectionSql('cards')} as section`))
        .select(db.raw(`${cardTierSql('cards')} as tier`))
        // Every printing, not just the plain one: the detail quotes all four
        // and the grid takes the plain one off the top. See Card.price.
        .if(!this.lean, (lean) => lean.preload('prices'))
        /*
         * An expansion first, then its promos a heading at a time, each in
         * collector order. Ordering by the heading rather than by the set is
         * what keeps a section whole: the award programmes of a year promo set
         * interleave by collector number, so ordering by number alone would
         * scatter every heading through the others.
         *
         * `number` is a string because a handful of printings are not plain
         * integers, so it is padded rather than cast: unpadded, card 10 sorts
         * before card 2.
         */
        .orderByRaw(`${catalogBlockSql('cards')} asc`)

      /*
       * A heading sorts by the lowest collector number under it, not by its
       * name.
       *
       * The promo sets are printed in programme order - store showdown at 01,
       * then the planetary qualifiers, and the galactic championship last - so
       * alphabetical put the first cards printed at the bottom of the tab.
       * Sorting on the numbers themselves would be worse still: a programme is
       * not one run of numbers, store showdown holds 1-6 and again 25-30, and
       * one prize wall spans ninety numbers straight through another
       * programme, so every heading would come back three or four times.
       * Taking the lowest of each keeps the block whole and puts it where its
       * first card says it belongs.
       *
       * The set travels with the number because a heading under an expansion
       * gathers two promo years at once, and the number alone let a 2026 card
       * decide where its 2025 block sat - which put the sector qualifiers
       * ahead of a championship printed sixty numbers earlier.
       */
      const order = `min(cards.set || lpad(cards.number, 4, '0')) over (partition by`
      query
        // The organised-play ladder first, so the championship prizes close a
        // set rather than open it; see PROGRAMME_ORDER.
        .orderByRaw(`${programmeRankSql('cards')} asc`)
        // A programme's kits in the order the events ran, and the printings no
        // kit lists yet after them; see PROMO_KITS.
        .orderByRaw('cards.kit_rank asc nulls last')
        .orderByRaw(`${order} ${cardSectionSql('cards')}) asc nulls first`)
        .orderByRaw(`${cardSectionSql('cards')} asc nulls first`)
        /*
         * A tier by the highest number under it, not the lowest: a kit lists
         * the cards it reuses from an older kit, printed earlier, and those
         * pulled their tier ahead - the Ashes of the Empire sector opened on
         * its event pack because six of its cards are numbered from Secrets of
         * Power's.
         */
        .orderByRaw(
          `max(cards.set || lpad(cards.number, 4, '0')) over (partition by ${cardSectionSql('cards')}, ${cardTierSql('cards')}) asc nulls first`
        )
        .orderByRaw(`${cardTierSql('cards')} asc nulls first`)
        // The tokens of a set close it; see TOKEN_TYPES.
        .orderByRaw(`${isTokenSql('cards')} asc`)

      /*
       * A borrowed prize closes the heading it was borrowed into rather than
       * opening it, and is sorted inside that heading rather than before it:
       * ranked any earlier it split the heading in two, once for the set's own
       * printings and once for the promo set's copies of the same award. See
       * borrowedByExpansionSql.
       */
      if (this.tab !== null) {
        query.orderByRaw(`case when ${catalogGroupSql('cards')} = ? then 0 else 1 end asc`, [
          this.tab,
        ])
      }

      query.orderBy('set', 'asc').orderByRaw("lpad(number, 4, '0') asc")
    }
    return query
  }

  /**
   * Every trait, keyword and artist the catalog holds, with how many cards
   * carry each: the filter panel's options and the facet pages' index.
   */
  async facets(): Promise<Record<CardFacet, FacetValue[]>> {
    const locale = localeService.isBase() ? null : localeService.get()
    const result = {} as Record<CardFacet, FacetValue[]>

    // One after the other: they share the request's transaction, which is one
    // connection, so firing them together would only queue them there.
    for (const [facet, column] of Object.entries(CARD_FACETS) as [
      CardFacet,
      (typeof CARD_FACETS)[CardFacet],
    ][]) {
      result[facet] = await facetValues(column, locale)
    }

    return result
  }

  /**
   * Every expansion the publisher lists, in the order it lists them.
   *
   * Read from the feed rather than kept here so a set turns up in the catalog
   * on its own the day it is published; which of them count as expansions is
   * still the curated call in SET_IN_ORDER, for the reason given there.
   */
  /**
   * The printings of a set only swudb.com has, attached to the cards they
   * reprint.
   *
   * A promo set reprints cards an expansion already has, so each printing is a
   * variant of that card rather than a card of its own - found by name and
   * subtitle, preferring the newest expansion that prints it. swudb's set page
   * names the cards without their subtitles, and two Icons cards are called
   * General Veers, so each printing is asked for once more to learn which one.
   * A printing whose card the catalog does not hold is left out: there is
   * nothing for it to be a printing of.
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
        // Not the publisher's uid, which these printings do not have yet: the
        // day the feed publishes the set, its own rows take over.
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
   * Hands a set over to the feed once the feed publishes it.
   *
   * Every printing read from swudb that now has an official twin - same set,
   * same number - gives way to it: collections, loans and wishes move across,
   * and the swudb row goes. Left alone, the gift box would show each card
   * twice, and a collection could not be tidied by hand anyway: a copy pins the
   * row it points at, and deleting under a wish deletes the wish.
   *
   * Two rows the same reader holds for both printings become one: copies are
   * added (they are cards on a shelf), loans follow the row that survives, and
   * of two wishes the larger stands (a wish is how many are wanted in total).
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
          /*
           * Weekly play is filed as an expansion of its own from Jump to
           * Lightspeed on - `JTLP` beside `JTL` - and inside the expansion
           * before that. Only the codes that name a real expansion are paired;
           * a promo set whose code happens to end in P is left alone.
           */
          parentSet: parent && isMainSet(parent) ? parent : null,
          mainSet: isMainSet(code),
          sortValue: entry.attributes.sortValue ?? null,
        }
      })
      .sort((a, b) => (a.sortValue ?? 0) - (b.sortValue ?? 0))
  }

  /**
   * One expansion, split into the cards it introduces and the printings of
   * them.
   *
   * A printing whose card belongs to another expansion - every promo does -
   * cannot be written yet, because the card may not have been imported. Those
   * are handed back for the job to flush once every expansion is in; see
   * importVariants.
   */
  /**
   * One set in one language, laid over the cards already imported.
   *
   * Runs after the English pass and joins on `cardUid`, which the publisher
   * keeps identical across languages - the title does too, being a proper noun,
   * but a title is not an identifier and two leaders share one often enough.
   *
   * A card the language has no row for is simply not written: the reader falls
   * back to English for that card alone, which is what a partly translated set
   * actually looks like.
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
        // The name in this language too: `Admiral Ackbar` is `Almirante Ackbar`
        // in Spanish, so the title is not a constant across the five.
        name: card.title!,
        // What a decklist written in this language spells the card as, with and
        // without the subtitle - sources write it both ways.
        key: cardKey(card.title!, card.subtitle || undefined),
        nameKey: cardKey(card.title!),
        /* No melee slug here, unlike the card. melee publishes its decklists
           against its own English card database, so the slug it links a card by
           is built from the English name - a slug built from the Italian one
           would match nothing, and `card_translations` has no column to put it
           in. Writing it anyway made every translation import fail outright,
           which is why translated rules text arrives only now. */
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
      // The plain printing is a printing of itself, so every price and every
      // image can be asked for the same way.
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
   * Attaches printings to the cards they belong to, dropping the ones whose
   * card is not in the catalog yet. Returns the uids that were written, so a
   * caller can retry the rest once more expansions are in.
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
   * Re-attaches decklists and standings to the catalog by name.
   *
   * Resolution happens once, when a tournament is imported, so a card the
   * catalog did not hold that day stays unresolved forever - and a change of
   * source drops every link at once. This walks the rows that carry a name and
   * no card and tries them again against the catalog as it stands now.
   *
   * Only the rows with nothing attached are touched: a link made at import
   * time was made against the same rule and there is nothing to gain by
   * redoing it.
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

    /*
     * One statement per card rather than one per row: a busy database holds
     * a quarter of a million deck card rows, and updating them name by name
     * would be a round trip each.
     */
    let deckCards = 0
    let leaders = 0
    let bases = 0

    /*
     * Walked by raw name, not by the map's own keys.
     *
     * `resolveByName` answers keyed by the normalised form - lowercased, with
     * the punctuation folded away - while the columns below hold the label as
     * the source wrote it. Iterating the map put "luke skywalker faithful
     * friend" into a `where name = ...` that could only ever match a row
     * spelled that way, so this pass linked nothing at all and every name it
     * was meant to rescue stayed on the unresolved page.
     */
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
   * Current price and daily history for one version of a card, in euro.
   *
   * `printing` is the entry the reader opened, and what comes back is that
   * version's finishes - the plain one and its foil, the hyperspace and its
   * own. Every other version is an entry of its own in the grid and is quoted
   * when it is opened, rather than being stacked behind this one.
   */
  async pricesFor(cardId: number | string, printing?: string | null): Promise<CardPrices> {
    const trx = transactionService.getTransaction()
    const id = Number(cardId)
    const family = printing ? printingFamily(printing) : null

    /*
     * Every printing of the version, priced or not.
     *
     * A printing with no quote is still worth showing: it has its own art and
     * its own collector number, and leaving it out would make the card look
     * like it was printed fewer ways than it was. The join is the other way
     * round from the obvious one for that reason - printings lead, prices
     * follow - and it goes through the card, because the price is filed under
     * the shop's name for the finish rather than the publisher's name for the
     * printing; see priceVariantSql.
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
      // An empty version rather than a null one: a bound null would have to be
      // cast on both sides of the comparison to be read as text at all.
      { id, family: family ?? '' }
    )
    const history = await trx.rawQuery(
      `select variant, to_char(day, 'YYYY-MM-DD') as day, coalesce(market, low) as price
       from card_price_points where card_id = :id order by day`,
      { id }
    )

    const toNumber = (value: unknown) =>
      value === null || value === undefined ? null : Number(value)

    // One rate for the whole card, today's; see CurrencyManager for why the
    // history is not converted day by day.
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
      // Ordered as the version lists its finishes rather than as the rows came
      // back, so the plain printing always leads; see PRINTING_FAMILIES.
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
   * Every name a decklist or a standing carries that reaches no card, with
   * what it cost.
   *
   * A name is resolved once, when its tournament is imported, and a name melee
   * spells its own way - a missing subtitle, an accent, a set symbol pasted
   * into the field - silently stays a string. Nothing else shows it: the deck
   * still renders, the card just has no picture and counts towards no
   * archetype, so a systematic misspelling can run for months unnoticed.
   *
   * Grouped by the name rather than listed deck by deck, because one bad
   * spelling is one problem however many decks played it - and it is the
   * spelling, not the deck, that has to be recognised. The decks follow under
   * it, capped, as the evidence.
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

    /*
     * A handful of decks per name, not all of them: a name played at every
     * event runs to hundreds of rows, and the tenth deck proves nothing the
     * second did not. Newest first, because a name that stopped appearing is
     * already fixed.
     */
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
   * The sets the catalog holds, in the order someone looks for them.
   *
   * Read from the cards rather than from SET_IN_ORDER: the catalog holds far
   * more sets than the meta uses, and a filter offering only the expansions
   * would hide the very cards this list exists to reach.
   *
   * Three bands, because the alphabet is not an order anyone wants here - it
   * opened on "A Lawless Time" and buried the newest set in the middle:
   *
   *  1. the expansions, newest first, which is what most lookups are for;
   *  2. the promo sets that belong to an expansion, following their parent in
   *     that same order, so a set and its promos stay together;
   *  3. the promos that belong to no expansion - conventions, judge, store
   *     showdown - by name, where the year leads and sorts them anyway.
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
        // A group is named by the table that made it; a set keeps its own name.
        name: CATALOG_GROUP_NAMES[code] ?? (row.name === null ? null : String(row.name)),
        mainSet: Boolean(row.main),
        sortValue: row.sort === null ? null : Number(row.sort),
        cards: Number(row.cards ?? 0),
      }
    })

    // Newest first, so the publisher's own ordering is negated rather than
    // used as-is: it runs oldest to newest. Read off the data rather than kept
    // in a list here, which is one fewer thing to update when a set ships.
    const releaseRank = (set: CatalogSet) => -(set.sortValue ?? 0)

    /*
     * Expansions, then the promo sets by year, then the fixed running order.
     *
     * The strip scrolls, so the order is what decides whether the ten sets
     * anyone opens daily are reachable without dragging it.
     */
    const band = (set: CatalogSet) => {
      if (set.mainSet) return 0
      if (isYearPromoSet(set.code)) return 1
      const fixed = (CATALOG_TAB_ORDER as readonly string[]).indexOf(set.code)
      return fixed === -1 ? CATALOG_TAB_ORDER.length + 2 : fixed + 2
    }

    return sets.sort((a, b) => {
      const bands = band(a) - band(b)
      if (bands !== 0) return bands

      // Inside a band, an expansion sorts by its own release and a promo by its
      // parent's, which is what keeps a promo next to the set it reprints.
      // Newest first inside a band: expansions by release, promo sets by year.
      if (isYearPromoSet(a.code)) return b.code.localeCompare(a.code)

      const rank = releaseRank(a)
      const other = releaseRank(b)
      if (rank !== other) return rank - other

      return (a.name ?? a.code).localeCompare(b.name ?? b.code)
    })
  }

  /**
   * The catalog as something to pick a card out of, rather than to browse.
   *
   * Not `list()`: that answers one row per *version*, so a leader with a
   * showcase and a prestige run comes back three times under one id - which a
   * picker renders as three identical rows and Svelte rejects outright as a
   * duplicate key. And expansions only, for the same reason resolveByName reads
   * them: a decklist is only ever attached to a main-set card, so offering a
   * promo printing hands back an id that matches no deck ever imported.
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
   * Resolves raw decklist and standings names against the catalog, keyed by the
   * normalised form so the caller can look up with `cardKey(name)`.
   *
   * `key` carries the subtitle and `name_key` does not; a decklist writes it
   * either way, so both are matched and the fuller one wins. Names that reach
   * no printing are simply absent from the map.
   *
   * A label whose subtitle reaches nothing is then retried on the name alone,
   * and only when that name reaches a single card: swu-db's own subtitles
   * carry typos, and a leader played by sixty people should not sit outside
   * the catalog because the catalog spells its subtitle wrong.
   */
  /**
   * The printings melee itself linked to, answered by slug.
   *
   * Tried before any name, and on its own: a slug is an identifier, where a
   * name is a description that sometimes happens to be unique. It is what
   * settles "Millennium Falcon" - five different cards, all legal at once, one
   * of which melee had already chosen when it rendered the page.
   *
   * Expansions only, for the same reason the name lookup is: a promo answering
   * for the card it reprints would pick a printing at random, and for a base it
   * would pick its rarity too, which is what the archetype is derived from.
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
      // First wins: a card reprinted in two expansions shares one slug, and the
      // first printing is the one that answers - see resolveNamesWith for why
      // it must not be the reprint.
      if (!bySlug.has(card.meleeSlug)) bySlug.set(card.meleeSlug, card)
    }
    return bySlug
  }

  private async resolveNamesWith(names: string[], withAliases: boolean): Promise<Resolution> {
    const labels = [...new Set(names)].filter((name) => cardKey(name))
    const keys = [...new Set(labels.map((name) => cardKey(name)))]
    const nameKeys = [...new Set(labels.map((name) => cardNameKey(name)).filter(Boolean))]
    if (keys.length === 0) return { byKey: new Map(), routes: new Map() }

    /*
     * Expansions only. The catalog also holds promo and convention printings of
     * these same cards, and a decklist names a card without saying which
     * printing - so letting one of those answer would be picking a printing at
     * random, and for a base it would pick its rarity too, which is what the
     * archetype is derived from.
     */
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .where('mainSet', true)
      .where((query) => query.whereIn('key', keys).orWhereIn('nameKey', [...keys, ...nameKeys]))
      /*
       * Oldest expansion first, because every pass below keeps the first row
       * it meets for a key - so a reprint answers as its first printing.
       * Icons 2027 reprints Echo Base, Mos Eisley and two more generic bases
       * as Special rather than Common, and a base's rarity is what decides its
       * archetype: had the reprint answered, every Mos Eisley deck would stop
       * being a Cunning deck.
       */
      .orderBy('setSort', 'asc')
      .orderBy('id', 'asc')

    /* How many different cards answer to each bare name; see below. */
    const cardsPerName = new Map<string, Set<string>>()
    for (const card of cards) {
      const keysUnderName = cardsPerName.get(card.nameKey) ?? new Set<string>()
      keysUnderName.add(card.key)
      cardsPerName.set(card.nameKey, keysUnderName)
    }

    const byKey = new Map<string, Card>()
    /** Which of the passes below answered each key; see ResolutionRoute. */
    const routes = new Map<string, ResolutionRoute>()
    const answer = (key: string, card: Card, route: ResolutionRoute) => {
      byKey.set(key, card)
      routes.set(key, route)
    }

    for (const card of cards) {
      if (!byKey.has(card.key)) answer(card.key, card, 'exact')
    }

    /*
     * The bare name only where it reaches a single card.
     *
     * The check used to live further down, applied to labels whose key had
     * missed - which let through the one case it was written for. A label that
     * *is* just a name has a key identical to its name key, so it had already
     * been filled in by this loop and never reached the check: "Millennium
     * Falcon" answered with whichever of the catalog's five came back first,
     * and recorded it as fact. Refusing here is refusing everywhere.
     */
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
     * Then the other languages, for the labels English could not place.
     *
     * A list registered in French arrives as `Luke Skywalker | Ami Fidèle`, and
     * sometimes as `Amiral Ackbar | Brillant Stratége` - the subtitle is always
     * translated and the name is too whenever it contains a word rather than
     * only a name. Either way it reaches nothing under the English key.
     * The translations already hold that spelling, and looking there turns a
     * whole language of decklists from unresolved into resolved without anyone
     * writing an alias by hand.
     *
     * Only where the key reaches one card, and only after English has had its
     * turn. Five languages in one index is five chances for two different cards
     * to normalise to the same string, and a resolution that picks one of them
     * at random is worse than none: an unresolved name shows up on the audit
     * page, a wrongly resolved one becomes a fact.
     */
    const missing = keys.filter((key) => !byKey.has(key))
    if (missing.length > 0) {
      const translated = await CardTranslation.query({ client: trx })
        .whereIn('key', missing)
        .preload('card')
      translated.sort(byFirstPrinting)

      /*
       * Counted in cards, not in rows. A card reprinted in a second set is two
       * rows of the same card, and counting rows made every reprint ambiguous:
       * `Ouvrir le Feu` reaches Open Fire in SOR and Open Fire in TWI and was
       * refused, while the English `Open Fire` resolved, because that pass
       * compares name and subtitle. Same rule here.
       */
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

    /*
     * And the translated name on its own, for the sources that write one.
     *
     * Same rule as the English name-only pass: only where the name reaches a
     * single printing. `Almirante Ackbar` is one card; `Ahsoka Tano` is a leader
     * and a unit in every language, and answering with either would be a coin
     * toss recorded as a fact.
     */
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

    /*
     * Last, so a hand-made answer beats every rule above it. It is the only
     * evidence here that somebody looked at the name and said what it is; the
     * rest is inference, and the alias exists precisely for the names inference
     * gets wrong or cannot reach at all.
     */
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
   * Every alias, with what it is actually doing now that the rest exists.
   *
   * Three verdicts, and only one of them is work worth keeping:
   *
   * `redundant`  the automatic passes reach the same card without it. Written
   *              before the translations did, or duplicating them.
   * `guess`      the key says no more than the card's name, and that name is
   *              shared by several cards. "millenium falcon" is a real one,
   *              pointing at Piece of Junk - and the catalog holds five
   *              Millennium Falcons, all legal at once. Whichever a list meant,
   *              this answers the same one every time.
   * `needed`     nothing else reaches the card, and the key says enough.
   *
   * "Says enough" is counted in words rather than matched against the subtitle,
   * because the part that identifies a card is usually its subtitle in another
   * language: `devastator a caccia della ribellione` says which Devastator
   * without sharing a word with "Hunting the Rebellion".
   */
  async aliasVerdicts(): Promise<AliasVerdict[]> {
    const trx = transactionService.getTransaction()

    const aliases = await CardNameAlias.query({ client: trx })
      .preload('card')
      .preload('user')
      .orderBy('key')

    if (aliases.length === 0) return []

    // What the automatic passes reach on their own, which is what makes an
    // alias redundant.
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

  /**
   * Removes aliases, and answers how many went.
   *
   * Taking one away is not a loss of information: the name goes back to the
   * unresolved page, where a person decides again. That is the point for a
   * guess - the answer depends on which list wrote it, so it has to be asked
   * every time rather than answered once and applied for ever.
   */
  async removeAliases(ids: number[]): Promise<number> {
    if (ids.length === 0) return 0

    const trx = transactionService.getTransaction()
    // Counted rather than trusted to the driver: `delete()` answers an array on
    // Postgres and a number elsewhere, and casting it hid a route that reported
    // success for an id that was never there.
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

  async resolveByName(names: string[]): Promise<Map<string, Card>> {
    const resolution = await this.resolveNames(names)
    return resolution.byKey
  }

  /**
   * The same resolution, with the pass that answered each name.
   *
   * For measuring rather than importing: how much of the archive resolves on
   * the catalog's own spelling, how much only because a translation carries it,
   * and how much rests on somebody having written an alias by hand. `aliases:
   * false` answers the last question by leaving them out, which is the whole
   * experiment - and it leaves the aliases themselves untouched, so nothing has
   * to be deleted to find out what they are holding up.
   */
  resolveNames(names: string[], options: { aliases?: boolean } = {}) {
    return this.resolveNamesWith(names, options.aliases !== false)
  }

  /**
   * Answers a name by hand, and applies it to what is already stored.
   *
   * Two effects, deliberately: the alias is what makes every future import
   * resolve the name, and the relink is what fixes the rows already in the
   * database - a reimport would eventually do it, but only for the tournaments
   * that happen to be reimported, and only when they are.
   */
  /**
   * One slot of one list, answered by hand.
   *
   * The alias's counterpart, for the names no rule will ever reach and no
   * dictionary should hold: `Coupe` in a French sideboard, `lando caltissian /
   * Les Yes Ouverts` typed from memory. An alias for either would be a
   * statement about every list that ever writes those words; this is a
   * statement about this one, which is all anybody can honestly make.
   *
   * `manual` is what makes it survive: the reread deletes an entry's slots and
   * writes them again, so an answer that were only a `card_id` would be undone
   * by the next run. See DecklistAuditManager.apply.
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
      // Cleared rather than left set: an assignment taken back is the reread's
      // again, and should resolve however the rules of the day resolve it.
      slot.manual = cardId !== null
      await slot.useTransaction(trx).save()
    }

    return { slots: slots.length }
  }

  async alias(name: string, cardId: number, userId: number | null) {
    const trx = transactionService.getTransaction()
    const key = cardKey(name)
    if (!key) {
      throw new Exception('That name cannot be resolved', { status: 422, code: 'E_UNUSABLE_NAME' })
    }

    const card = await Card.find(cardId, { client: trx })
    if (!card) throw new Exception('No such card', { status: 422, code: 'E_UNKNOWN_CARD' })

    /*
     * An alias is one answer for ever, so it must not be asked a question whose
     * answer changes.
     *
     * The archive holds a real one: `millenium falcon` - a typo, one `n` short -
     * pointing at Piece of Junk. There are five different Millennium Falcons,
     * all legal at once, and a list that writes the name badly might mean any of
     * them; this answers Piece of Junk every time. Same for `cad ban` and
     * `cade bane`, which pick one of five Cad Banes.
     *
     * The test is in words rather than in matching text, because the part that
     * identifies a card is usually its subtitle in another language: `devastator
     * a caccia della ribellione` says which Devastator without sharing a word
     * with "Hunting the Rebellion". Where the key says no more than the name and
     * the name is shared, the honest answer is to refuse - and to read the
     * printing off the decklist page, which is where melee has already said
     * which one it is. See meleeSlug.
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

    /*
     * Every spelling that normalises to this key, not just the one submitted:
     * the same card reaches us as "Vader " and "vader", they are one answer,
     * and leaving the others behind would put the name straight back on the
     * unresolved page.
     */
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
   * A compact index the frontend fetches once and keeps in memory: a decklist
   * view renders sixty cards, and a request per card would be absurd. Image
   * URLs are not stored here because they are derivable from set and number.
   *
   * A name is not unique. Dozens of characters exist as both a Leader and a
   * Unit - Ahsoka Tano, Boba Fett - and "Vigilance" is an Event with no Base
   * of that name at all, even though it is one of the aspect buckets our base
   * column uses. So every printing that a key can reach is emitted, and the
   * caller says which type it wants; picking the first match here would show
   * the unit where the leader belongs.
   */
  /**
   * Every printing of one card, as things a collector can own.
   *
   * Distinct from `pricesFor`, which answers the same question for money and is
   * keyed by the shop's word for a finish. This is keyed by the row id, because
   * what goes in a collection is one printing and the id is what names it.
   */
  async printingsOf(cardId: number | string): Promise<CardPrintingOption[]> {
    const trx = transactionService.getTransaction()
    const variants = await CardVariant.query({ client: trx })
      .where('cardId', Number(cardId))
      // Expansion printings first, then the promos, each in collector order -
      // the plain copy is what most people are looking for.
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
   * The cards before and after this one in its set, in collector order.
   *
   * What a reader filling a binder from the card page walks through, one card
   * at a time. Only cards that have the version being looked at: walking the
   * Prestige of a set skips the two hundred cards that have none, rather than
   * landing on each of them. The set is the card's own - a weekly-play promo
   * walks its expansion, which is where its card sits.
   *
   * Tokens go last rather than by number: they share numbers with the cards,
   * and "TIE Fighter" between two leaders is a stop nobody wants.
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

  async artIndex(): Promise<CardArtEntry[]> {
    // Expansions only, for the same reason resolveByName is: the art index is
    // keyed by name, and a promo would answer for a card it merely reprints.
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .where('mainSet', true)
      .select('id', 'set', 'number', 'key', 'nameKey', 'type', 'frontArt', 'backArt')
      // The first printing draws the card, as it answers for it; see resolveNamesWith.
      .orderBy('setSort', 'asc')
      .orderBy('id', 'asc')

    /*
     * The art swaps with the language, the type does not.
     *
     * A translated card is a different picture - the file is SWH01it_005 - so
     * the two art columns are replaced wherever the language has them. The type
     * stays English on purpose: this index is keyed by it and the client looks a
     * card up by asking for `Leader` or `Base`, so a translated key would turn
     * every lookup into a miss.
     *
     * Swapped here rather than joined in SQL because the entries below are built
     * from these rows twice over, and a second source of truth for the same two
     * columns is how one of them ends up stale.
     */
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

    /*
     * A name without its subtitle is only usable where it reaches one card.
     * Two leaders are called Chancellor Palpatine, and emitting the first of
     * them under the bare name meant a lookup that fell back to it drew the
     * wrong one - which is worse than drawing nothing. Reprints of the same
     * card are not a collision: they share the full key too.
     */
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
        // One printing per key per type is enough to draw a picture.
        const dedupe = `${key}|${card.type}`
        if (!key || seen.has(dedupe)) continue
        if (key === card.nameKey && (cardsPerName.get(dedupe)?.size ?? 0) > 1) continue
        seen.add(dedupe)
        entries.push({ k: key, f: card.frontArt, b: card.backArt, t: card.type })
      }
    }

    /*
     * The aspect buckets deliberately get nothing.
     *
     * A deck on a generic base is identified by its aspect, so "Vigilance" and
     * "Command Force" are archetype names with no printing behind them. Any
     * common base of that aspect used to stand in for the bucket, which drew a
     * real card - a reader looking at Vigilance Force was shown Nightsister
     * Lair and had every reason to think that was the base the deck played. The
     * callers pass an aspect tint and a label instead, so the gap reads as the
     * aspect rather than as a card nobody registered.
     */
    return entries
  }
}
