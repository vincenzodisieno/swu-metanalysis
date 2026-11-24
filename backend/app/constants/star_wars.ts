/**
 * How many copies of one card a deck may hold.
 *
 * A deckbuilding rule rather than a chosen threshold, which is why "runs the
 * playset" means what it means - and why the client can label it without being
 * told the number.
 */
export const MAX_COPIES = 3

/** The main deck the rules ask for before a base moves it. */
export const MAIN_DECK_SIZE = 50

const DECK_SIZE_RULE = /minimum deck size is (increased|decreased) by (\d+)/i

/**
 * The main deck a base asks for.
 *
 * Read off the card's own text rather than listed by name: Data Vault says
 * "increased by 10" and Thermal Oscillator "decreased by 5", and the next base
 * that moves the number will say it the same way - a list of names would be
 * wrong from the day that set is imported.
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
export const COMMON_BASE_SUFFIX: Record<string, string> = {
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

  /*
   * The branches mirror baseArchetype() one for one, and the order matters.
   *
   * Only an unresolved base falls back to the scraped name. A base that
   * resolved and has no aspect at all - Lake Country is the one in print - is
   * still a card with a name, and reading it as unresolved put the raw name
   * from the standings in the meta table while the decklist page showed the
   * catalog's. Two spellings of one archetype, and in a language other than
   * English two different archetypes.
   */
  return `case
    when ${alias}.id is null then ${fallback}
    when ${alias}.rarity = 'Common' and ${alias}.aspects->>0 is not null
      then (case ${alias}.set ${suffix} else ${alias}.aspects->>0 end)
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
/**
 * The expansions, in release order - and, deliberately, the only sets a
 * decklist name is ever resolved against.
 *
 * The catalog also holds promo, judge and convention sets, which reprint these
 * cards under their own codes. Those are worth browsing and pricing, but they
 * must never win a name lookup: the archetype of a deck is derived from its
 * base's rarity, and a promo printing carrying a different one would rewrite
 * that archetype for every deck playing it.
 *
 * Curated rather than derived. swu-db publishes no flag for it, and inferring
 * it from card counts would reclassify a set the first time someone prints an
 * unusual one - silently, and in the numbers everyone reads.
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
] as const

export type SwuSet = (typeof SET_IN_ORDER)[number]

/** Whether a set code is an expansion, and so usable for name resolution. */
export function isMainSet(code: string): boolean {
  return (SET_IN_ORDER as readonly string[]).includes(code.toUpperCase())
}

/**
 * Sets the catalog shows behind one tab, because nobody browses them apart.
 *
 * A convention exclusive is six cards; the judge sheets are six, nineteen and
 * two. As tabs of their own they are eight entries in a strip that has to
 * scroll, each holding less than a screen. Grouped, they are three - and the
 * cards inside stay told apart by the separator each set gets. Anything not
 * listed here is its own tab: the expansions, and the year promo sets that are
 * big enough to browse.
 */
export const CATALOG_GROUPS: Record<string, { code: string; name: string }> = {
  C24: { code: 'CONV', name: 'Convention Exclusives' },
  C25: { code: 'CONV', name: 'Convention Exclusives' },
  C26: { code: 'CONV', name: 'Convention Exclusives' },
  J24: { code: 'JUDGE', name: 'Judge Promos' },
  J25: { code: 'JUDGE', name: 'Judge Promos' },
  /*
   * What is left over: a gift box, an accessory promo, a film tie-in, a store
   * exclusive. A tab each would be four entries holding two cards, six, two and
   * two.
   *
   * The store showdown sets are gone from here because they are gone from the
   * source: the publisher files a showdown prize as a printing of the card it
   * reprints, not as a set, so it turns up under its own expansion with an
   * `SS` variant type rather than behind a tab of its own.
   */
  G25: { code: 'OTHER', name: 'Other' },
  G26: { code: 'OTHER', name: 'Other' },
  GG: { code: 'OTHER', name: 'Other' },
  MV26: { code: 'OTHER', name: 'Other' },
  CST: { code: 'OTHER', name: 'Other' },
}

/**
 * Where a tab sits once the expansions and the year promo sets are placed.
 *
 * The expansions lead, newest first, because they are what anyone opens; then
 * the promo sets by year for the same reason. What follows is a fixed running
 * order rather than an alphabetical one - alphabetical put conventions after
 * the store showdowns for no reason a reader could see.
 */
export const CATALOG_TAB_ORDER = ['CONV', 'JUDGE', 'OTHER'] as const

/**
 * Printings that are the same version of a card in a different finish, and the
 * version they belong to.
 *
 * The catalog browses versions, not cards: a prestige frame, a showcase and a
 * store showdown champion are not the plain card in another wrapper - each has
 * its own art, its own collector number and a price with nothing to do with
 * it, so each is an entry of its own. What a version gathers is the same
 * treatment sold in more than one grade: the foil is the same picture on
 * shinier stock, the hyperspace art comes out of the same packs, and the
 * serialized run is the prestige frame numbered - one treatment the shop
 * happens to sell three ways, so it is one entry with three prices rather than
 * three entries of the same frame.
 *
 * Members are listed in the order they are offered, so the first is the
 * printing the entry is drawn from. Anything not listed is a version on its
 * own, which is every prize tier and every treatment the publisher prints
 * apart.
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

/** The version a printing belongs to; its own name when it is one by itself. */
export function printingFamily(variant: string): string {
  return PRINTING_FAMILY_OF[variant] ?? variant
}

/** Where a printing sits inside its version; the first is the one on show. */
export function printingRank(variant: string): number {
  const index = PRINTING_FAMILIES[printingFamily(variant)]?.indexOf(variant) ?? -1
  return index === -1 ? 0 : index
}

/**
 * The names a version's prices are filed under.
 *
 * A price is labelled against the card row it was matched to rather than
 * against the printing it is of - see printingVariant - so the plain product
 * of a weekly-play promo is filed as `Standard` and its foil as `Standard
 * Foil`, whatever the publisher calls those printings. The version the card
 * row itself is - the anchor - is therefore read under those names, and every
 * other version under its own.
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

/** The same order as printingRank, for the query that picks the entry's printing. */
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
 * The name a printing's price is filed under, given the card it hangs off.
 *
 * The bridge between the two vocabularies: the publisher names printings and
 * the shop names finishes, and the price import speaks the second - see
 * familyPriceVariants for why. Only the card's own printing has to be
 * translated; every other printing is filed under the publisher's name for it.
 *
 * That printing takes the foil quote when it is the only one, which is not a
 * fallback but the truth about several promos: a prize wall card is printed
 * foil and sold as one product, so the shop files it as a foil while the
 * publisher knows one printing. Where the publisher does print both, the foil
 * quote belongs to the foil printing and this one keeps the plain.
 */
export function priceVariantSql(cardAlias: string, printingAlias: string): string {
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
    ) then 'Standard'
    else 'Standard Foil'
  end`
}

/**
 * The counters a game hands out, which are printed with the set but are not
 * cards anyone puts in a deck.
 *
 * They carry the collector numbers of the first few leaders - the Armorer and
 * a Mandalorian token are both ASH 1 - so left in number order they land in
 * the middle of the leaders, which is where nobody looks for a shield token.
 */
export const TOKEN_TYPES = ['Token Unit', 'Token Upgrade', 'Credit Token', 'Force Token'] as const

export function isTokenSql(alias: string): string {
  const list = TOKEN_TYPES.map((type) => `'${type}'`).join(', ')
  return `(${alias}.type in (${list}))`
}

/**
 * The organised-play ladder, in the order a reader climbs it.
 *
 * Not alphabetical, and not the collector number either. Under an expansion a
 * heading holds only the prizes that expansion happened to supply, so its
 * lowest number says nothing about where the programme sits - Jump to
 * Lightspeed's championship prizes are numbered below its sector ones, which
 * put the biggest event first. This is the ladder, so the cards worth most
 * come last.
 */
export const PROGRAMME_ORDER: Record<string, string> = {
  SS: 'Store Showdown',
  PQ: 'Planetary Qualifier',
  SQ: 'Sector Qualifier',
  RQ: 'Regional Qualifier',
  GC: 'Galactic Championship',
}

const KIT_SEPARATOR = ' · '

/**
 * Where a heading sits on that ladder; anything else sorts after all of them.
 *
 * Read off the part before the kit, so every kit of a programme sits on the
 * programme's rung; see PROMO_KITS.
 */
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
 * Which event's kit a year promo was handed out in, in the order the events
 * ran.
 *
 * A programme is not one event. Every set has its own store showdowns and
 * qualifiers, each with its own prize wall and packs, so under one "Sector
 * Qualifier" heading the cards of one season sat mixed with the next one's,
 * and nothing told a reader what was handed out at the event they went to.
 * The year set records the programme and nothing else, and the publisher has
 * no field for the season, so it is written down here - from the prize lists
 * swu-competitivehub publishes per event.
 *
 * A list of numbers rather than a range, because kits reuse each other's
 * cards: the Ashes of the Empire sector hands out six event-pack cards the
 * Secrets of Power one had printed, and those are listed under both. The
 * programme is part of the key because the numbers alone collide - 2025's
 * championship VIP promos are numbered 1 to 4, over its first store showdown.
 *
 * `label` is a set code where the kit belongs to a set, shown as that set's
 * name; season zero's qualifiers belonged to none, and a championship is one
 * event a year, named by it - under an expansion two years of championship
 * prizes otherwise share one heading. Printings not listed - a kit the
 * publisher has printed since - stay under the bare programme heading until
 * they are.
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

/** `'70-79, 86'` is eleven collector numbers. */
function kitNumbers(spec: string): number[] {
  return spec.split(',').flatMap((part) => {
    const [from, to = from] = part.split('-').map(Number)
    return Array.from({ length: to - from + 1 }, (_, index) => from + index)
  })
}

/**
 * One row per printing per kit holding it, joined onto the catalog's
 * printings by set, number and programme.
 */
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

/** A promo set filed by year rather than by expansion: `P25`, `P26`. */
export function isYearPromoSet(code: string): boolean {
  return /^P\d\d$/.test(code)
}

export const CATALOG_GROUP_NAMES: Record<string, string> = Object.fromEntries(
  Object.values(CATALOG_GROUPS).map((group) => [group.code, group.name])
)

/**
 * Which tab a card belongs to: its own set, the expansion it was printed
 * alongside, or the group it shares with its siblings.
 */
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
 * The heading a card sits under inside its tab, or null for the expansion's
 * own cards, which need none - they are what the tab is.
 *
 * Read in order, because each rule is narrower than the one under it: a promo
 * printed alongside an expansion is headed by what kind of promo it is, a set
 * sharing a tab with its siblings by its own name, and only then does the
 * award programme come into it.
 *
 * That last cut is what makes the year promo sets readable. They are one set
 * of a hundred and seventy cards, and the programme is the only thing telling
 * a store showdown prize from a galactic championship one. Not the expansion
 * the card comes from: a single programme hands out prizes from three or four
 * of them, so cutting that way turns six headings into twenty. The expansion
 * the event ran under is another matter - that is which kit the card was in,
 * and it follows the programme in the heading; see PROMO_KITS.
 *
 * The promo's heading drops the expansion's name from the front of the set's -
 * under Spark of Rebellion the heading is "OP Promo", not "Spark of Rebellion -
 * OP Promo". Spelled as "no hyphen until the dash" rather than with a lazy
 * quantifier: a `?` in this string is read as a bind placeholder and rewritten
 * to `$1` before Postgres ever sees the pattern.
 *
 * An expansion's own cards are the plain printings of it and nothing else: the
 * prestige and showcase runs are printed with the set but are versions of it,
 * so they get a heading of their own rather than sitting among the cards they
 * reprint at whatever collector number they happen to carry.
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
 * Which band of a tab a heading belongs to: the expansion's own cards, the
 * other ways those same cards were printed, then what was handed out at an
 * event.
 *
 * Replaces ordering by `main_set`, which no longer separates the two: a store
 * showdown champion is a printing of an expansion card, so it carries the
 * expansion's flag while belonging with the prizes - and split that way its
 * heading appeared twice in one tab, once for the printings and once for the
 * promo set's own copies.
 */
export function catalogBlockSql(alias: string): string {
  return `case
    when ${cardSectionSql(alias)} is null then 0
    when ${cardSectionSql(alias)} = ${printingFamilySql(alias)} then 1
    else 2
  end`
}

/**
 * The award a promo card was handed out for, under the programme heading.
 *
 * A programme runs to fifty cards and hands out a dozen different things, so
 * the heading alone still leaves a wall. The placements are kept together
 * rather than split one per finish: champion, finalist, the tops, judge and
 * participation are one row of a prize table, and eight headings of two cards
 * each would be worse than the wall they replace.
 *
 * Null outside the year promo sets - a weekly-play promo is one kind of thing
 * and needs no second cut.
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
 * A year's promos are shown under the expansion each card comes from, as well
 * as under the promo set itself.
 *
 * `P25` and `P26` are filed by the year the prize was handed out, not by the
 * set the card belongs to, so without this a Legends of the Force card handed
 * out at a regional is nowhere to be found under Legends of the Force - and
 * that is the first place anyone looks for it. It stays in the promo set too,
 * because the season is the other way people look. These are the only cards
 * the catalog shows twice.
 *
 * Matched on name and subtitle against the expansions, which is what ties a
 * promo to its printing: the promo carries its own set and number, so there is
 * no key to follow. The two that match nothing stay in the promo set alone.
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
