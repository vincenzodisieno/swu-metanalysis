/**
 * swu-db's set codes to TCGplayer's, for the sets where they disagree.
 *
 * The expansions happen to use the same code on both sides - `SOR` is `SOR` -
 * which is why the price import has worked so far by matching codes directly.
 * The promo sets do not agree on anything: swu-db files a weekly-play promo
 * under `SOROP`, TCGplayer under `SOR-WPP`; judge promos are `J24` and `J25`
 * on one side and a single `JDG` on the other.
 *
 * Only pairs that are certain are listed. A wrong entry here does not leave a
 * card unpriced, which is visible and harmless - it prices it off a different
 * product, which is silent and wrong.
 */
export const PRICE_SET_CODES: Record<string, string | string[]> = {
  /*
   * An expansion is several groups on the shop's side.
   *
   * The publisher files a weekly-play promo, a prerelease and an event
   * exclusive as printings of the expansion, so they arrive under `SOR`; the
   * shop sells them as groups of their own. From Jump to Lightspeed the
   * publisher split weekly play off into a set - `JTLP` - and those pair one
   * to one.
   */
  SOR: ['SOR', 'SOR-WPP', 'PRE', 'EEP'],
  SHD: ['SHD', 'SHD-WPP', 'PRE'],
  TWI: ['TWI', 'TWI-WPP', 'PRE'],

  JTLP: 'JTL-WPP',
  LOFP: 'LOFWPP',
  SECP: 'SECWPP',
  LAWP: 'LAW-WPP',
  ASHP: 'ASHWPP',

  // Convention exclusives and the gift box, by year.
  C24: 'CE2024',
  C25: 'CE2025',
  C26: 'CE2026',
  G25: 'GFT',

  // TCGplayer keeps one group for every judge promo, where the publisher
  // splits them by year.
  J24: 'JDG',
  J25: 'JDG',

  /*
   * The other direction: the publisher files a year's prizes under one set and
   * the shop splits them by programme, so one set of ours is spread over
   * several groups. Worked out by comparing card names group by group rather
   * than by reading the titles.
   */
  P25: ['OPP', 'SN1', 'JDG', 'EEP'],
  P26: ['SN1', 'OPP', 'JDG'],

  // The one group TCGplayer publishes with no abbreviation, so it is named
  // instead; see groupHandles.
  GG: 'GAMEGENIC PROMOS',
}

/**
 * How a group in the feed is recognised: its abbreviation, or its name when it
 * has none.
 *
 * Every group but one carries an abbreviation, and that is the code the table
 * above pairs with. "Gamegenic Promos" carries an empty one, so its six cards
 * were written off as unreachable - they are not, the group just has to be
 * looked up the other way.
 */
export function groupHandles(group: { abbreviation: string | null; name: string }): string[] {
  const handles = [group.name.toUpperCase()]
  if (group.abbreviation) handles.unshift(group.abbreviation.toUpperCase())
  return handles
}

/**
 * Names swu-db spells wrong, and what TCGplayer calls them.
 *
 * Three typos, each of which cost its card a price: a zero for the letter O in
 * a droid's name, a doubled article, a singular where the card says plural.
 * They are corrected here rather than in the catalog because the catalog is a
 * faithful copy of its source - rewriting it on import would make our rows
 * disagree with swu-db for everything else that reads them.
 */
export const NAME_ALIASES: Record<string, string> = {
  'c-3p0': 'C-3PO',
  'one hell of a a pilot': 'One Hell of a Pilot',
  "darth revan's lightsaber": "Darth Revan's Lightsabers",
}

/**
 * The printing tiers TCGplayer writes in brackets after a card's name, keyed by
 * how swu-db ends the `variant_type` that means the same thing.
 *
 * This is what makes a promo set matchable at all. `Mace Windu - Party Crasher`
 * is four products in Organized Play Promos - champion, finalist, top 4, top 8
 * - all carrying collector number 2, and four rows in our catalog. Without the
 * tier they collapse onto one key and three of the four go unpriced.
 */
export const TIER_SUFFIXES: Record<string, string> = {
  'champion': 'Champion',
  'finalist': 'Finalist',
  'judge': 'Judge',
  'top 4': 'Top 4',
  'top 8': 'Top 8',
  'top 16': 'Top 16',
  'day two': 'Day 2',
  'vip promo': 'Galactic Championship VIP',
}

/**
 * Store Showdown numbers its printings by a suffix on the collector number
 * rather than in `variant_type`: `2-C`, `2-F`, `2-4`, `2-8` are the champion,
 * finalist, top 4 and top 8 copies of card 2.
 */
export const TIER_NUMBER_SUFFIXES: Record<string, string> = {
  'C': 'Champion',
  'F': 'Finalist',
  '4': 'Top 4',
  '8': 'Top 8',
}

/** The group that holds judge printings, and nothing else. */
export const JUDGE_GROUP = 'JDG'

/**
 * Groups where TCGplayer collapses several of swu-db's sets into one, and the
 * collector numbering restarts inside each of them.
 *
 * Prerelease Promos holds six products under two distinct numbers; Judge
 * Promos holds fifty-seven under thirty-five, with `1` alone naming nine
 * different cards. The number stops being an identifier there, so matching on
 * it would price one card and silently drop its namesakes. They wait for a
 * match on the card's name instead, which is what actually distinguishes them.
 */
export const MERGED_GROUPS = ['PRE', 'JDG', 'OPP', 'SN1', 'EEP'] as const

/**
 * Groups TCGplayer publishes with no collector numbers at all.
 *
 * `SECWPP` has forty products and forty empty `Number` fields, so there is
 * nothing to join on. Same remedy as the merged groups - the card's name - and
 * the same reason for waiting rather than guessing.
 */
export const UNNUMBERED_GROUPS = ['SECWPP'] as const

/**
 * Sets deliberately left unpriced, with the reason, so nobody re-derives the
 * same dead end.
 *
 * `TSOR` is the token sheet - experience, shield, and their hyperspace
 * printings. Tokens come in the packs and are not sold as products, so
 * TCGplayer lists no price for them and never will.
 */
export const UNPRICED_SETS = ['TSOR'] as const

/**
 * The TCGplayer groups a set's prices live in - more than one where TCGplayer
 * splits by programme what swu-db files by year. Empty where none is known.
 */
export function priceGroupCodes(set: string): string[] {
  const code = set.toUpperCase()
  if ((UNPRICED_SETS as readonly string[]).includes(code)) return []

  const mapped = PRICE_SET_CODES[code] ?? code
  return Array.isArray(mapped) ? mapped : [mapped]
}

/** Whether that group can be matched by collector number at all. */
export function matchesByNumber(groupCode: string): boolean {
  return (
    !(MERGED_GROUPS as readonly string[]).includes(groupCode) &&
    !(UNNUMBERED_GROUPS as readonly string[]).includes(groupCode)
  )
}
