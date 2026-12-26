import { TURNED_PICTURE, type CardLocale } from '#constants/cards'
import { readOfficial } from '#services/official_api'

/*
 * The publisher's card database, turned into this app's words. Everything that knows the
 * shape of its answers is in this file, so that the next move is one file to rewrite.
 */

/** One printing of one card, in the words this app uses. */
export type OfficialPrinting = {
  /** The publisher's id of the document, which only the detail page asks for. */
  id: string
  cardUid: string
  /** The same for every printing of a card, reprints in later sets included. */
  gameId: string
  /** The printings that stand for the card, the first one ever printed before today's. */
  mainUids: string[]
  /** A printing somebody would call the card itself, not a hyperspace or a prize of it. */
  isPlain: boolean
  set: string
  setName: string | null
  number: string
  variantType: string
  rarity: string | null
  frontArt: string | null
  backArt: string | null
  title: string
  subtitle: string | null
  type: string | null
  aspects: string[]
  arenas: string[]
  traits: string[]
  keywords: string[]
  cost: number | null
  power: number | null
  hp: number | null
  isUnique: boolean
  text: string | null
  deployBox: string | null
  epicAction: string | null
  /** Whether the card's page has rulings to read; the list only counts them. */
  hasRulings: boolean
}

export type OfficialSet = { id: string; code: string; name: string; releaseDate: string | null }

export async function officialSets(): Promise<OfficialSet[]> {
  const filters = await readOfficial<{ sets?: { value?: string; count?: number }[] }>(
    'card-database/filters',
    { locale: 'en' }
  )

  const ids = (filters.sets ?? []).flatMap(({ value, count }) => (value && count ? [value] : []))
  const sets = await aFewAtATime(ids, officialSet)
  return sets.filter((set) => set !== null)
}

/** The list of sets has no codes; any card of the set carries its own. */
async function officialSet(id: string): Promise<OfficialSet | null> {
  const page = await readOfficial<CardPage>('card-database/cards', {
    ...ALL_PRINTINGS,
    'filters[sets]': id,
    'locale': 'en',
    'limit': '1',
  })
  const set = documentsOf(page)[0]?.set
  if (!set?.code) return null

  return {
    id,
    code: setCode(set.code),
    name: set.name ?? set.code,
    releaseDate: set.releaseDate ?? null,
  }
}

/**
 * Every printing of a set in one language. `onePerCard` asks for a quarter of the data:
 * the printing the publisher shows for each card, which may be a reprint in another set.
 */
export async function officialPrintings(
  setId: string,
  locale: CardLocale,
  options: { onePerCard?: boolean } = {}
): Promise<OfficialPrinting[]> {
  const pageAt = (page: number) =>
    readOfficial<CardPage>('card-database/cards', {
      ...(options.onePerCard ? {} : ALL_PRINTINGS),
      'filters[sets]': setId,
      locale,
      'limit': String(PAGE_SIZE),
      'page': String(page),
    })

  const first = await pageAt(1)
  const others: number[] = []
  for (let page = 2; page <= pageCount(first); page += 1) others.push(page)
  const pages = [first, ...(await aFewAtATime(others, pageAt))]

  const printings: OfficialPrinting[] = []
  for (const document of pages.flatMap(documentsOf)) {
    const printing = printingOf(document, locale)
    if (printing) printings.push(printing)
  }
  return printings
}

export type OfficialDetail = { artist: string | null; rules: string | null }

/** What only the page of a single card says, by the id of its printing. */
export async function officialDetails(ids: string[]): Promise<Map<string, OfficialDetail>> {
  const details = await aFewAtATime(ids, officialDetail)
  return new Map(ids.map((id, index) => [id, details[index]]))
}

async function officialDetail(id: string): Promise<OfficialDetail> {
  const detail = await readOfficial<{
    artist?: Named | null
    card?: { cardNotes?: { docs?: unknown[] } | null } | null
  }>(`card-database/card-printing/${id}`, { locale: 'en' })

  return { artist: detail.artist?.name ?? null, rules: rulingsOf(detail.card?.cardNotes?.docs) }
}

export function printingOf(
  document: PrintingDocument,
  locale: CardLocale
): OfficialPrinting | null {
  const { card } = document
  const cardUid = printingUid(document)
  if (!document.id || !cardUid || !card?.id || !card.title || !document.set?.code) return null
  if (document.cardNumber === null || document.cardNumber === undefined) return null

  const back = card.reverse
  const type = card.types?.[0]?.name ?? null
  const isLeader = card.types?.[0]?.isLeader === true

  return {
    id: document.id,
    cardUid,
    gameId: card.id,
    mainUids: [paddedUid(card.cardUID), printingUid(card.defaultCardPrinting)].filter(
      (uid) => uid !== null
    ),
    isPlain: PLAIN_KINDS.has(document.printingType?.slug ?? ''),
    set: setCode(document.set.code),
    setName: document.set.name ?? null,
    number: String(document.cardNumber),
    variantType: variantName(document.variantType?.name),
    rarity: document.rarity?.name ?? null,
    frontArt: pictureOf(document),
    backArt: pictureOf(document.reverse),
    title: card.title,
    subtitle: card.subtitle || null,
    type,
    aspects: names(card.aspects),
    arenas: names(card.arenas),
    traits: names(card.traits),
    // A leader's two sides are one card to whoever searches it.
    keywords: [...new Set([...names(card.keywords), ...names(back?.keywords)])],
    ...figuresOf(card, type),
    isUnique: card.unique === true,
    text: plainText(card.abilityText_html, locale),
    deployBox: isLeader ? plainText(back?.abilityText_html, locale) : null,
    epicAction: plainText(card.auxiliaryText_html, locale),
    hasRulings: (card.cardNotes?.docs?.length ?? 0) > 0,
  }
}

/** The feed writes a zero where the card has no such figure at all. */
function figuresOf(card: NonNullable<PrintingDocument['card']>, type: string | null) {
  // A leader has a cost only on the side that is deployed.
  const cost = card.cost ?? card.reverse?.cost ?? null
  const power = card.power ?? null
  const hp = card.hp ?? null

  if (type === 'Event') return { cost, power: null, hp: null }
  if (type === 'Base') return { cost: null, power: null, hp }
  // One leader is never deployed: it turns into another leader, and has no figures.
  if (type === 'Leader' && !cost && !power && !hp) return { cost: null, power: null, hp: null }
  return { cost, power, hp }
}

/** The rules text without its markup, with the icons spelled out as the cards' readers do. */
export function plainText(html: string | null | undefined, locale: CardLocale): string | null {
  if (!html) return null

  const text = html
    .replace(ICON, (_, icon: string) => `${GAP}${iconName(icon, locale)}${GAP}`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|quot|amp|lt|gt|nbsp);/g, (_, entity: string) => ENTITIES[entity])
    .replace(NEEDLESS_GAP, '$1')
    .replaceAll(GAP, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

  return text || null
}

function iconName(icon: string, locale: CardLocale): string {
  const words = ICON_WORDS[locale]
  const cost = icon.match(/^cost_(\d+)$/)?.[1]
  if (cost) return `${cost} ${cost === '1' ? words.resource : words.resources}`
  return words.icons[icon] ?? icon
}

function rulingsOf(notes: unknown[] | undefined): string | null {
  const texts = (notes ?? []).flatMap((note) => {
    const text = plainText((note as { noteText_html?: string } | null)?.noteText_html, 'en')
    return text ? [text] : []
  })
  return texts.join('\n') || null
}

/**
 * What tells a printing apart from every other. Those from before the move kept the id the
 * catalog already knows them by; a printing added since has only the document's own.
 */
function printingUid(document: Pick<PrintingDocument, 'id' | 'legacyUid'> | null | undefined) {
  return paddedUid(document?.legacyUid) ?? document?.id ?? null
}

/** The feed keeps some ids as numbers, and a number loses its leading zero. */
const paddedUid = (uid: string | number | null | undefined): string | null =>
  uid === null || uid === undefined || uid === '' ? null : String(uid).padStart(10, '0')

/** Weekly play sets became `JTLWP` with the move; here, and in every link, they are `JTLP`. */
const setCode = (code: string) => code.toUpperCase().replace(/WP$/, 'P')

/** The Carbonite serialized of Secrets of Power, renamed; prices are filed under the old name. */
function variantName(name: string | null | undefined): string {
  if (!name) return 'Standard'
  return RENAMED_VARIANTS[name] ?? name
}

/**
 * The 400px cut: the original is a megabyte, and no page shows a card larger.
 *
 * Most leaders and bases are stored lying on their side, and nothing in the address says
 * so: it is written after it, where whoever draws the picture finds it and a server
 * asked for the file never sees it.
 */
function pictureOf(side: Side | null | undefined): string | null {
  const picture = side?.cardImage?.sizes?.w400 ?? side?.cardImage
  if (!picture?.url) return null

  const isTall = (picture.height ?? 0) > (picture.width ?? 0)
  const isTurned = side?.orientation === 'horizontal' && isTall
  return encodeURI(picture.url) + (isTurned ? TURNED_PICTURE : '')
}

const names = (list: Named[] | null | undefined): string[] =>
  (list ?? []).flatMap((entry) => (entry.name ? [entry.name] : []))

/** The answer comes in three lists, each with pages of its own under one page number. */
const documentsOf = (page: CardPage): PrintingDocument[] =>
  GROUPS.flatMap((group) => page[group]?.docs ?? [])

const pageCount = (page: CardPage): number =>
  Math.max(...GROUPS.map((group) => page[group]?.totalPages ?? 0))

/** In order, and never more than a few requests open: it is somebody else's server. */
async function aFewAtATime<Item, Result>(
  items: Item[],
  work: (item: Item) => Promise<Result>
): Promise<Result[]> {
  const results: Result[] = []
  for (let start = 0; start < items.length; start += AT_ONCE) {
    const batch = items.slice(start, start + AT_ONCE)
    results.push(...(await Promise.all(batch.map(work))))
  }
  return results
}

/** About 35 KB a printing, whatever is asked for, so a page is a few megabytes. */
const PAGE_SIZE = 100
const AT_ONCE = 4
/** Unasked, a promo set answers empty: each of its cards is shown under another set. */
const ALL_PRINTINGS = { 'filters[printingType]': 'all' }
const GROUPS = ['leaders', 'bases', 'other'] as const
const PLAIN_KINDS = new Set(['standard', 'reprint'])
const RENAMED_VARIANTS: Record<string, string> = {
  'Serialized Prestige - Rose Gold': 'Serialized Prestige Rose Gold',
  'Serialized Prestige - Yellow Gold': 'Serialized Prestige Gold',
}
/**
 * Icons sit against the words around them, on the site as on the card. Spelled out they
 * need a space, except by a bracket, punctuation or a space that is already there.
 */
const GAP = '\uE000'
const NEEDLESS_GAP = /(^|[\s[(“"\uE000])\uE000|\uE000(?=$|[\s\]),.:;”"])/gm
const ICON = /<i class="lexical-icon[^"]*" data-icon="([^"]+)">[^<]*<\/i>/g

const ENTITIES: Record<string, string> = {
  '#39': "'",
  'quot': '"',
  'amp': '&',
  'lt': '<',
  'gt': '>',
  'nbsp': ' ',
}

type IconWords = { resource: string; resources: string; icons: Record<string, string> }

const ICON_WORDS: Record<CardLocale, IconWords> = {
  en: {
    resource: 'resource',
    resources: 'resources',
    icons: {
      exhaust: 'Exhaust',
      vigilance: 'Vigilance',
      command: 'Command',
      aggression: 'Aggression',
      cunning: 'Cunning',
      heroism: 'Heroism',
      villainy: 'Villainy',
    },
  },
  it: {
    resource: 'risorsa',
    resources: 'risorse',
    icons: {
      exhaust: 'Esaurire',
      vigilance: 'Vigilanza',
      command: 'Comando',
      aggression: 'Offensiva',
      cunning: 'Astuzia',
      heroism: 'Eroismo',
      villainy: 'Malvagità',
    },
  },
  de: {
    resource: 'ressource',
    resources: 'ressourcen',
    icons: {
      exhaust: 'Erschöpfe',
      vigilance: 'Wachsamkeit',
      command: 'Befehl',
      aggression: 'Aggression',
      cunning: 'Raffinesse',
      heroism: 'Heldentum',
      villainy: 'Niedertracht',
    },
  },
  fr: {
    resource: 'ressource',
    resources: 'ressources',
    icons: {
      exhaust: 'Inclinez',
      vigilance: 'Vigilance',
      command: 'Commandement',
      aggression: 'Agressivité',
      cunning: 'Ruse',
      heroism: 'Héroïsme',
      villainy: 'Infâmie',
    },
  },
  es: {
    resource: 'recurso',
    resources: 'recursos',
    icons: {
      exhaust: 'Agota',
      vigilance: 'Vigilancia',
      command: 'Mando',
      aggression: 'Agresividad',
      cunning: 'Astucia',
      heroism: 'Heroísmo',
      villainy: 'Maldad',
    },
  },
}

type Named = { name?: string | null }
type Picture = { url?: string | null; width?: number | null; height?: number | null }
type Side = {
  orientation?: string | null
  cardImage?: (Picture & { sizes?: { w400?: Picture | null } | null }) | null
}

type CardFace = {
  types?: (Named & { isLeader?: boolean | null })[] | null
  aspects?: Named[] | null
  arenas?: Named[] | null
  traits?: Named[] | null
  keywords?: Named[] | null
  cost?: number | null
  power?: number | null
  hp?: number | null
  unique?: boolean | null
  title?: string | null
  subtitle?: string | null
  abilityText_html?: string | null
  auxiliaryText_html?: string | null
}

export type PrintingDocument = Side & {
  id?: string
  legacyUid?: string | number | null
  cardNumber?: number | string | null
  card?:
    | (CardFace & {
        id?: string | null
        cardUID?: string | number | null
        defaultCardPrinting?: { id?: string; legacyUid?: string | number | null } | null
        reverse?: CardFace | null
        cardNotes?: { docs?: unknown[] } | null
      })
    | null
  printingType?: { slug?: string | null } | null
  variantType?: Named | null
  rarity?: Named | null
  set?: (Named & { code?: string | null; releaseDate?: string | null }) | null
  reverse?: Side | null
}

type CardPage = Partial<
  Record<(typeof GROUPS)[number], { docs?: PrintingDocument[]; totalPages?: number }>
>
