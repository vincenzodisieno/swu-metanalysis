/**
 * How many copies of one card a deck may hold.
 *
 * A deckbuilding rule rather than a chosen threshold, which is why "runs the
 * playset" means what it means - and why the client can label it without being
 * told the number.
 */
export const MAX_COPIES = 3

export const ASPECTS = ['Vigilance', 'Command', 'Aggression', 'Cunning'] as const

export type Aspect = (typeof ASPECTS)[number]

export type BaseColor = 'blue' | 'green' | 'red' | 'yellow' | 'gray'

/**
 * The one thing about a base that is a design decision rather than a fact in
 * the catalog. Everything else an archetype needs — whether a base is generic,
 * which aspect it belongs to — is derived from the card itself.
 */
export const ASPECT_COLOR_MAP: Record<Aspect, BaseColor> = {
  Vigilance: 'blue',
  Command: 'green',
  Aggression: 'red',
  Cunning: 'yellow',
}

export const UNKNOWN_COLOR: BaseColor = 'gray'

export function baseColor(aspect: string | null | undefined): BaseColor {
  return ASPECT_COLOR_MAP[aspect as Aspect] ?? UNKNOWN_COLOR
}

/**
 * Sets whose common bases are a variant of the plain aspect base rather than
 * the plain base itself, so the two do not collapse into one archetype. The
 * distinction is in the card's rules text, which the catalog does not expose
 * as a field, but it holds for the whole set.
 */
const COMMON_BASE_SUFFIX: Record<string, string> = {
  LOF: ' Force',
  LAW: ' Splash',
}

/**
 * A base is either generic or it is the archetype.
 *
 * Every set prints two common bases per aspect that do nothing but hold hit
 * points, so a deck on one of them is identified by its aspect. Rare and
 * special bases each have an ability worth building around, so they name the
 * archetype themselves. Verified against all 91 printed bases.
 */
export function baseArchetype(card: {
  name: string
  rarity: string | null
  set: string
  aspects: string[]
}): string {
  if (card.rarity !== 'Common') return card.name

  const aspect = card.aspects[0]
  if (!aspect) return card.name

  return `${aspect}${COMMON_BASE_SUFFIX[card.set] ?? ''}`
}

/**
 * The same rule as baseArchetype(), for queries that group by archetype and
 * would otherwise have to pull every row into JS to do it. `alias` is the
 * cards alias joined on entries.base_card_id; `fallback` is the raw scraped
 * name, used when the base matched no printing.
 */
export function baseArchetypeSql(alias: string, fallback: string): string {
  const suffix = Object.entries(COMMON_BASE_SUFFIX)
    .map(([set, text]) => `when '${set}' then (${alias}.aspects->>0) || '${text}'`)
    .join(' ')

  return `case
    when ${alias}.id is null or ${alias}.aspects->>0 is null then ${fallback}
    when ${alias}.rarity = 'Common' then (case ${alias}.set ${suffix} else ${alias}.aspects->>0 end)
    else ${alias}.name
  end`
}

/**
 * The aspect an archetype is coloured by.
 *
 * Only guessed from the name when the base matched no printing at all — a base
 * that resolved and still has no aspect (Lake Country) is genuinely aspectless
 * and must come back null, or the first word of its name gets read as one.
 */
export function aspectSql(alias: string, fallback: string): string {
  return `case when ${alias}.id is null then split_part(${fallback}, ' ', 1) else ${alias}.aspects->>0 end`
}

/** Leaders are spelled "Name, Subtitle" everywhere they are shown. */
export function leaderLabelSql(alias: string, fallback: string): string {
  return `coalesce(${alias}.name || coalesce(', ' || ${alias}.subtitle, ''), ${fallback})`
}

/**
 * Playable sets in release order, which is also the order the catalog import
 * walks them in. IBH (Intro Battle: Hoth) and TS26 (Twin Suns 2026) are small
 * standalone releases rather than main expansions, but their cards are legal
 * and turn up in decklists, so a catalog without them leaves those rows with
 * no art and no cost.
 */
export const SET_IN_ORDER = [
  'SOR',
  'SHD',
  'TWI',
  'JTL',
  'LOF',
  'IBH',
  'SEC',
  'LAW',
  'TS26',
  'ASH',
] as const

export type SwuSet = (typeof SET_IN_ORDER)[number]
