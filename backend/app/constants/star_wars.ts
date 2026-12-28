/** Deckbuilding rule: at most three copies of one card per deck (a "playset"). */
export const MAX_COPIES = 3

/** Minimum main deck before a base changes it. */
export const MAIN_DECK_SIZE = 50

const DECK_SIZE_RULE = /minimum deck size is (increased|decreased) by (\d+)/i

/**
 * Read off the base's own text (Data Vault "increased by 10", Thermal Oscillator
 * "decreased by 5") rather than a list of names, so a new base needs no change.
 */
export function mainDeckSize(base: { text?: string | null } | null | undefined): number {
  const rule = base?.text ? DECK_SIZE_RULE.exec(base.text) : null
  if (!rule) return MAIN_DECK_SIZE
  const by = Number(rule[2])
  return rule[1].toLowerCase() === 'increased' ? MAIN_DECK_SIZE + by : MAIN_DECK_SIZE - by
}

export const ASPECTS = ['Vigilance', 'Command', 'Aggression', 'Cunning'] as const

export type Aspect = (typeof ASPECTS)[number]

export type BaseColor = 'blue' | 'green' | 'red' | 'yellow' | 'gray'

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
 * The colours of a card, in the order it prints them. Heroism and Villainy are not among
 * them: a leader who has only those has no colour, one with two aspects may have two.
 */
export function coloursOf(aspects: string[]): Aspect[] {
  return aspects.filter((aspect): aspect is Aspect => ASPECTS.includes(aspect as Aspect))
}

/**
 * Sets whose common bases are a variant (Force, splash) of the plain aspect base,
 * kept as separate archetypes. The catalog has no field for it, but it holds set-wide.
 */
export const COMMON_BASE_SUFFIX: Record<string, string> = {
  LOF: ' Force',
  LAW: ' Splash',
}

/**
 * Common bases only hold hit points, so a deck on one is identified by its
 * aspect; rare and special bases have an ability to build around and name the
 * archetype themselves.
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

const ASPECT_ARCHETYPES = new Set(
  ASPECTS.flatMap((aspect) => [
    aspect,
    ...Object.values(COMMON_BASE_SUFFIX).map((suffix) => `${aspect}${suffix}`),
  ])
)

/**
 * Whether a base archetype names an aspect rather than a card. "Vigilance" is also an
 * Event, so looking its art up by name would put the wrong picture beside a deck.
 */
export function isAspectArchetype(base: string): boolean {
  return ASPECT_ARCHETYPES.has(base)
}

/** SQL twin of baseArchetype(); `fallback` is the raw scraped name, for an unresolved base. */
export function baseArchetypeSql(alias: string, fallback: string): string {
  const suffix = Object.entries(COMMON_BASE_SUFFIX)
    .map(([set, text]) => `when '${set}' then (${alias}.aspects->>0) || '${text}'`)
    .join(' ')

  // Branch order mirrors baseArchetype(). Only an unresolved base falls back to the
  // scraped name: an aspectless resolved one (Lake Country) keeps the catalog name,
  // or the meta table and the decklist page spell one archetype two ways.
  return `case
    when ${alias}.id is null then ${fallback}
    when ${alias}.rarity = 'Common' and ${alias}.aspects->>0 is not null
      then (case ${alias}.set ${suffix} else ${alias}.aspects->>0 end)
    else ${alias}.name
  end`
}

/**
 * Guessed from the name only when the base matched no printing: a resolved base
 * with no aspect (Lake Country) must stay null, not take its name's first word.
 */
export function aspectSql(alias: string, fallback: string): string {
  return `case when ${alias}.id is null then split_part(${fallback}, ' ', 1) else ${alias}.aspects->>0 end`
}

export function leaderLabelSql(alias: string, fallback: string): string {
  return `coalesce(${alias}.name || coalesce(', ' || ${alias}.subtitle, ''), ${fallback})`
}

/**
 * Expansions in release order, and the only sets decklist names resolve against:
 * a promo reprint with a different rarity would change the archetype of every
 * deck on that base. IBH and TS26 are small standalone releases but tournament
 * legal. Curated by hand because the publisher has no flag for it, and a set must be
 * here before its first tournament, or its decks resolve to nothing.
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
  'HMW',
  'IC27',
  'SKY',
] as const

export type SwuSet = (typeof SET_IN_ORDER)[number]

export function isMainSet(code: string): boolean {
  return (SET_IN_ORDER as readonly string[]).includes(code.toUpperCase())
}

/** Small promo sets that share one catalog tab; any set not listed gets its own. */
export const CATALOG_GROUPS: Record<string, { code: string; name: string }> = {
  C24: { code: 'CONV', name: 'Convention Exclusives' },
  C25: { code: 'CONV', name: 'Convention Exclusives' },
  C26: { code: 'CONV', name: 'Convention Exclusives' },
  J24: { code: 'JUDGE', name: 'Judge Promos' },
  J25: { code: 'JUDGE', name: 'Judge Promos' },
  // No store showdown sets: the publisher files those prizes as `SS` printings of
  // the card they reprint, so they appear under that card's expansion.
  G25: { code: 'OTHER', name: 'Other' },
  G26: { code: 'OTHER', name: 'Other' },
  GG: { code: 'OTHER', name: 'Other' },
  MV26: { code: 'OTHER', name: 'Other' },
  CST: { code: 'OTHER', name: 'Other' },
}

/** Order of the grouped tabs, after the expansions (newest first) and the year promo sets. */
export const CATALOG_TAB_ORDER = ['CONV', 'JUDGE', 'OTHER'] as const

/**
 * Printings that are one catalog entry sold in several grades (foil, hyperspace,
 * serialized), keyed by that entry. Members are in offer order, so the first is
 * the one shown; an unlisted variant is an entry of its own.
 */
export const PRINTING_FAMILIES: Record<string, readonly string[]> = {
  'Standard': ['Standard', 'Standard Foil', 'Hyperspace', 'Hyperspace Foil'],
  'Prestige': [
    'Standard Prestige',
    'Foil Prestige',
    'Serialized Prestige',
    'Serialized Prestige Rose Gold',
    'Serialized Prestige Gold',
  ],
  'Weekly Play': ['Weekly Play', 'Weekly Play Foil'],
}

const PRINTING_FAMILY_OF: Record<string, string> = Object.fromEntries(
  Object.entries(PRINTING_FAMILIES).flatMap(([family, members]) =>
    members.map((member) => [member, family])
  )
)

export function printingFamily(variant: string): string {
  return PRINTING_FAMILY_OF[variant] ?? variant
}

export function printingRank(variant: string): number {
  const index = PRINTING_FAMILIES[printingFamily(variant)]?.indexOf(variant) ?? -1
  return index === -1 ? 0 : index
}

/**
 * Prices are labelled against the card row they matched, not the printing (see
 * printingVariant), so the card row's own version reads under the Standard names.
 */
export function familyPriceVariants(family: string, anchor: boolean): readonly string[] {
  if (anchor) return PRINTING_FAMILIES.Standard
  return PRINTING_FAMILIES[family] ?? [family]
}

export function printingFamilySql(alias: string): string {
  const cases = Object.entries(PRINTING_FAMILY_OF)
    .filter(([member, family]) => member !== family)
    .map(([member, family]) => `when '${member}' then '${family}'`)
    .join('\n    ')

  return `case ${alias}.variant_type
    ${cases}
    else ${alias}.variant_type
  end`
}

export function printingRankSql(alias: string): string {
  const cases = Object.values(PRINTING_FAMILIES)
    .flatMap((members) => members.map((member, index) => ({ member, index })))
    .filter(({ index }) => index > 0)
    .map(({ member, index }) => `when '${member}' then ${index}`)
    .join('\n    ')

  return `case ${alias}.variant_type
    ${cases}
    else 0
  end`
}

/**
 * The price name a printing is filed under. Only the card's own printing needs
 * translating: it takes the foil quote when that is the only one (prize wall
 * promos are sold only as foil), unless the publisher prints a separate foil.
 * Which quotes there are is asked of the market of the price being joined.
 */
export function priceVariantSql(
  cardAlias: string,
  printingAlias: string,
  priceAlias: string
): string {
  const printing = `${printingAlias}.variant_type`
  const card = `${cardAlias}.variant_type`

  return `case
    when ${printing} <> ${card} then ${printing}
    when exists (
      select 1 from card_variants foil
      where foil.card_id = ${printingAlias}.card_id and foil.variant_type = ${card} || ' Foil'
    ) then 'Standard'
    when exists (
      select 1 from card_prices plain
      where plain.card_id = ${printingAlias}.card_id and plain.variant = 'Standard'
        and plain.source = ${priceAlias}.source
    ) then 'Standard'
    else 'Standard Foil'
  end`
}

/**
 * Tokens reuse the leaders' collector numbers (ASH 1 is both the Armorer and a
 * Mandalorian token), so they are told apart by type to keep them out of the leaders.
 */
export const TOKEN_TYPES = ['Token Unit', 'Token Upgrade', 'Credit Token', 'Force Token'] as const

export function isTokenSql(alias: string): string {
  const list = TOKEN_TYPES.map((type) => `'${type}'`).join(', ')
  return `(${alias}.type in (${list}))`
}

/** The organised-play ladder, smallest event first; collector numbers do not follow it. */
export const PROGRAMME_ORDER: Record<string, string> = {
  SS: 'Store Showdown',
  PQ: 'Planetary Qualifier',
  SQ: 'Sector Qualifier',
  RQ: 'Regional Qualifier',
  GC: 'Galactic Championship',
}

const KIT_SEPARATOR = ' · '

/** Ranked on the heading before the kit, so every kit shares its programme's rung. */
export function programmeRankSql(alias: string): string {
  const cases = Object.values(PROGRAMME_ORDER)
    .map(
      (name, index) =>
        `when split_part(${cardSectionSql(alias)}, '${KIT_SEPARATOR}', 1) = '${name}' then ${index}`
    )
    .join('\n    ')

  return `case
    ${cases}
    else ${Object.keys(PROGRAMME_ORDER).length}
  end`
}

/**
 * Which event's kit each year promo was handed out in, in the order the events
 * ran, transcribed from swu-competitivehub's prize lists: the publisher records
 * no season. Number lists rather than ranges because kits reuse each other's
 * cards, and keyed by programme because numbers collide across programmes.
 * `label` is a set code (shown as its name), a season or a championship year.
 */
export const PROMO_KITS: { set: string; programme: string; label: string; numbers: string }[] = [
  { set: 'P25', programme: 'SS', label: 'JTL', numbers: '1-6' },
  { set: 'P25', programme: 'PQ', label: 'JTL', numbers: '7-12' },
  { set: 'P25', programme: 'SQ', label: 'Season 0', numbers: '39-51' },
  { set: 'P25', programme: 'RQ', label: 'Season 0', numbers: '52-64' },
  { set: 'P25', programme: 'SS', label: 'LOF', numbers: '13-18' },
  { set: 'P25', programme: 'PQ', label: 'LOF', numbers: '19-24' },
  { set: 'P25', programme: 'SQ', label: 'LOF', numbers: '119-149' },
  { set: 'P25', programme: 'RQ', label: 'LOF', numbers: '151-177' },
  { set: 'P25', programme: 'SS', label: 'SEC', numbers: '25-30' },
  { set: 'P25', programme: 'PQ', label: 'SEC', numbers: '31-36' },
  { set: 'P25', programme: 'GC', label: '2025', numbers: '1-117' },
  { set: 'P26', programme: 'SQ', label: 'SEC', numbers: '38-68' },
  { set: 'P26', programme: 'RQ', label: 'SEC', numbers: '70-79, 86-95, 102-108' },
  { set: 'P26', programme: 'SS', label: 'LAW', numbers: '2-7' },
  { set: 'P26', programme: 'PQ', label: 'LAW', numbers: '8-13' },
  {
    set: 'P26',
    programme: 'RQ',
    label: 'LAW',
    numbers: '71, 73, 75, 79-85, 87, 89, 91, 95-101, 110-116',
  },
  { set: 'P26', programme: 'GC', label: '2026', numbers: '118-203' },
  { set: 'P26', programme: 'SS', label: 'ASH', numbers: '14-19' },
  { set: 'P26', programme: 'PQ', label: 'ASH', numbers: '20-25' },
  { set: 'P26', programme: 'SQ', label: 'ASH', numbers: '50, 54, 56, 59-61, 204-239' },
  { set: 'P26', programme: 'SS', label: 'HMW', numbers: '26-31' },
  { set: 'P26', programme: 'PQ', label: 'HMW', numbers: '32-37' },
  { set: 'P26', programme: 'SQ', label: 'HMW', numbers: '228-233, 240-275' },
  { set: 'P26', programme: 'RQ', label: 'HMW', numbers: '96-99, 101, 279-289' },
]

function kitNumbers(spec: string): number[] {
  return spec.split(',').flatMap((part) => {
    const [from, to = from] = part.split('-').map(Number)
    return Array.from({ length: to - from + 1 }, (_, index) => from + index)
  })
}

/** One row per printing per kit holding it, so a reused card appears once per kit. */
export function promoKitsSql(): string {
  const rows = PROMO_KITS.flatMap((kit, rank) =>
    kitNumbers(kit.numbers).map(
      (number) => `('${kit.set}', '${number}', '${kit.programme} %', '${kit.label}', ${rank})`
    )
  )

  return `(
    select kit.set, kit.number, kit.pattern, coalesce(expansion.set_name, kit.label) as name, kit.rank
    from (values ${rows.join(', ')}) as kit(set, number, pattern, label, rank)
    left join (select distinct on (set) set, set_name from cards where main_set) expansion
      on expansion.set = kit.label
  )`
}

export function isYearPromoSet(code: string): boolean {
  return /^P\d\d$/.test(code)
}

export const CATALOG_GROUP_NAMES: Record<string, string> = Object.fromEntries(
  Object.values(CATALOG_GROUPS).map((group) => [group.code, group.name])
)

export function catalogGroupSql(alias: string): string {
  const cases = Object.entries(
    Object.entries(CATALOG_GROUPS).reduce<Record<string, string[]>>((all, [set, group]) => {
      all[group.code] = [...(all[group.code] ?? []), set]
      return all
    }, {})
  )
    .map(([code, sets]) => {
      const list = sets.map((set) => `'${set}'`).join(', ')
      return `when ${alias}.set in (${list}) then '${code}'`
    })
    .join('\n    ')

  return `case
    ${cases}
    else coalesce(${alias}.parent_set, ${alias}.set)
  end`
}

/**
 * The heading a card sits under inside its tab; null for an expansion's plain
 * printings. Branches go narrowest first. Year promos are headed by award
 * programme (then kit), not by origin expansion, which would split six headings
 * into twenty. Keep `?` out of this SQL: it is read as a bind placeholder.
 */
export function cardSectionSql(alias: string): string {
  const grouped = Object.keys(CATALOG_GROUPS)
    .map((set) => `'${set}'`)
    .join(', ')

  const programmes = Object.entries(PROGRAMME_ORDER)
    .map(
      ([prefix, name]) =>
        `when ${alias}.variant_type like '${prefix} %' then '${name}' || coalesce('${KIT_SEPARATOR}' || ${alias}.kit, '')`
    )
    .join('\n    ')

  return `case
    when ${alias}.main_set and ${printingFamilySql(alias)} = 'Standard' then null
    when ${alias}.set in (${grouped}) then ${alias}.set_name
    ${programmes}
    else coalesce(nullif(${printingFamilySql(alias)}, 'Standard'), ${alias}.set_name)
  end`
}

/**
 * A tab's bands: the expansion's own cards, its other printings, then event
 * prizes. Not `main_set`: a store showdown prize carries its expansion's flag.
 */
export function catalogBlockSql(alias: string): string {
  return `case
    when ${cardSectionSql(alias)} is null then 0
    when ${cardSectionSql(alias)} = ${printingFamilySql(alias)} then 1
    else 2
  end`
}

/**
 * The award under a programme heading. Placements (champion, top N, judge,
 * participation) share one heading rather than a two-card heading each.
 */
export function cardTierSql(alias: string): string {
  const prefixes = Object.keys(PROGRAMME_ORDER).join('|')

  return `case
    when ${alias}.variant_type !~ '^(${prefixes}) ' then null
    when ${alias}.variant_type ~ '(Champion|Finalist|Top [0-9]+|Participation|Judge|Day (Two|Three))$'
      then 'Placements'
    else regexp_replace(${alias}.variant_type, '^(${prefixes}) ', '')
  end`
}

/**
 * Year promos (P25, P26) also show under the expansion the card comes from,
 * where readers look first. Matched by name and subtitle, since the promo
 * carries its own set and number and there is no key to follow.
 */
export function borrowedByExpansionSql(alias: string): string {
  return `(${alias}.set ~ '^P[0-9][0-9]$' and exists (
    select 1 from cards origin
    where origin.main_set
      and origin.set = ?
      and origin.name = ${alias}.name
      and coalesce(origin.subtitle, '') = coalesce(${alias}.subtitle, '')
  ))`
}
