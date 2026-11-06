/**
 * What the card catalog can be searched and narrowed by, named once for both
 * sides: the page writes these fields into its ListQuery and the facet routes
 * into their addresses, and CardManager answers to exactly these.
 */

/** Every aspect a card can carry, the four colours and the two alignments. */
export const CARD_ASPECTS = [
  'Vigilance',
  'Command',
  'Aggression',
  'Cunning',
  'Heroism',
  'Villainy',
] as const

export type CardAspect = (typeof CARD_ASPECTS)[number]

export const CARD_TYPES = ['Leader', 'Base', 'Unit', 'Event', 'Upgrade'] as const

export const CARD_ARENAS = ['Ground', 'Space'] as const

/** Rarest last, the order a collector reads them in. */
export const CARD_RARITIES = ['Common', 'Uncommon', 'Rare', 'Special', 'Legendary'] as const

/**
 * The catalog narrowed to one person's copies; see CardManager.forOwner.
 *
 * `owned` and `missing` answer for the version a tile is, the same count the
 * tile's badge shows, so the filter and the number under the picture can never
 * disagree. `lent` is copies of yours somebody else is holding, `borrowed` is
 * copies of somebody else's you are.
 *
 * `playset` is "missing" for somebody who plays: the cards held in fewer copies
 * than a deck can run - three, or one for a leader or a base - counted across
 * every printing, since a deck does not care which. One tile per card, the
 * plain one, because the question is about the card and not about a version.
 */
export const COLLECTION_VIEWS = ['owned', 'missing', 'playset', 'lent', 'borrowed'] as const

/** How many copies of a card a deck can hold, by type. */
export const PLAYSET_COPIES = 3

export type CollectionView = (typeof COLLECTION_VIEWS)[number]

/**
 * The catalog's own pages, one per value of a facet: `/cards/traits/Mandalorian`.
 *
 * Each maps the address segment to the ListQuery field it presets, so a facet
 * page is the catalog with one filter already on and an address search engines
 * can index. The value in the address is the English one the catalog stores,
 * the same in every language: it is what the filter matches, and translating
 * it would give one page four addresses.
 */
export const CARD_FACETS = {
  traits: 'traits',
  keywords: 'keywords',
  artists: 'artist',
} as const

export type CardFacet = keyof typeof CARD_FACETS

export const isCardFacet = (value: unknown): value is CardFacet =>
  typeof value === 'string' && Object.hasOwn(CARD_FACETS, value)

/** Longest a search may be; a rules text is shorter than this. */
export const CARD_SEARCH_MAX = 120
