/**
 * The axes a reader can turn the standings on.
 *
 * The ranking has always been one grouping - leader plus base - and that is one
 * answer to a question with six. "What is the format made of" is a different
 * question from "which leaders are winning" and from "which colours are
 * winning", and each of them is the same rows counted at a different grain.
 *
 * Declared here rather than on either side, because both have to agree: the
 * frontend names the tab and the backend builds the `group by` from it.
 */
export const META_DIMENSIONS = [
  'leaderBase',
  'leader',
  'base',
  'aspect',
  'leaderAspects',
  'set',
] as const

export type MetaDimension = (typeof META_DIMENSIONS)[number]

/** The grouping the ranking has always had, and what a reader sees first. */
export const DEFAULT_META_DIMENSION: MetaDimension = 'leaderBase'

/**
 * How much of its weight a list keeps for each week behind the newest one in scope.
 *
 * Relevance says what the next event will look like, and over a whole set a deck everybody
 * dropped after two weeks still led it. Asked to foresee the week after on the 66 weeks of
 * the seven sets then on record, the plain share was off by 32 points in a hundred and this
 * by 27; pushing the trend further than that added nothing.
 */
export const KEPT_EACH_WEEK = 0.5

/** Which way a deck is going: its share of late against its share of the whole scope. */
export type Movement = 'up' | 'steady' | 'down'

export const isMetaDimension = (value: string): value is MetaDimension =>
  (META_DIMENSIONS as readonly string[]).includes(value)

/**
 * Which populations of decks the ranking can be read over.
 *
 * Not a dimension: this narrows which entries are counted rather than how they
 * are grouped, and the three are the questions people actually ask - what
 * everybody brought, what made the cut, what won. It rides on the placement
 * filter that already exists; see the cuts below.
 */
export const META_POPULATIONS = ['all', 'cut', 'winners'] as const

export type MetaPopulation = (typeof META_POPULATIONS)[number]

/**
 * The placement each population means, or null for "every deck".
 *
 * A winner is a first place rather than a final appearance: melee records the
 * standing, and second at a Sunday store event is not a win.
 */
export const POPULATION_CUTS: Record<MetaPopulation, number | null> = {
  all: null,
  cut: 8,
  winners: 1,
}

/**
 * The ways the whole field can be split into groups and read at once.
 *
 * Not dimensions: a dimension ranks archetypes against each other, and these
 * ask what the field is made of - a question no single archetype is large
 * enough to answer, because each one is a slice of a few per cent.
 *
 * `base` is the one people argue about: a base is either plain hit points, or
 * hit points plus a fixed epic action the whole set shares - Force in LOF,
 * splash access in LAW - or a card with an ability of its own, which is then
 * the archetype. Three different deckbuilding decisions, not two.
 *
 * `leaderForce` is the leader's own trait, and is deliberately named after the
 * leader: "Force" also names a kind of base, and a cut called Force with bases
 * in it was read as the other thing entirely.
 */
export const META_CUTS = ['base', 'leaderForce'] as const

export type MetaCut = (typeof META_CUTS)[number]

export const isMetaCut = (value: string): value is MetaCut =>
  (META_CUTS as readonly string[]).includes(value)

/**
 * The groups each cut can produce, in the order they are shown.
 *
 * A group with nothing in it is left out by the query rather than listed empty:
 * a set that printed no splash bases has no splash row, which is the truth
 * about that set.
 */
export const CUT_GROUPS: Record<MetaCut, readonly string[]> = {
  base: ['plain', 'force', 'splash', 'ability', 'unknown'],
  leaderForce: ['force', 'other'],
}

/**
 * The labels a meta win rate reads as, one axis and one rule: see bandOf in
 * MetaManager. Here so the pages name them from the same list the API sends.
 */
export const BANDS = ['above', 'level', 'below', 'thin'] as const
export type Band = (typeof BANDS)[number]

/**
 * When a card is a deck's signature rather than one of its colours' staples:
 * its main-deck inclusion here at least half as high again as across every list
 * on the same leader aspects (see DeckCardStats.lift), and in at least a third
 * of the archetype's lists - the share below which a card is somebody's choice
 * rather than the archetype's. Written down because it is a choice: the lift is
 * a measurement, where it starts to mean "signature" is not.
 */
export const SIGNATURE_LIFT = 1.5
export const SIGNATURE_MIN_INCLUSION = 33

/**
 * How many cards of one deck wear the label. A leader few others share the colours of
 * clears the lift on every card it runs, and a label on every row says nothing.
 */
export const SIGNATURE_COUNT = 6

/**
 * The most decks the matchup matrix is ever asked for. Every deck of a set squared was
 * eleven megabytes of cells of which nobody read a hundredth; past the most played ones
 * the question is about one deck, which has its own answer.
 */
export const MATRIX_LIMIT = 40
