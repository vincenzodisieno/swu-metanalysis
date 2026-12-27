import type { GroupKey } from '#constants/deck_groups'

/**
 * What goes on the Instagram page: what each day talks about and what its pictures hold.
 *
 * The backend writes a post down as slides of plain figures and the frontend draws them,
 * so a picture asked for twice - by whoever previews it and by Instagram itself - says the
 * same thing even if an import ran in between.
 */
export const SOCIAL_PLACES = ['feed', 'story'] as const
export type SocialPlace = (typeof SOCIAL_PLACES)[number]

/** What a post of the feed can be about. */
export const FEED_KINDS = [
  'winners',
  'podium',
  'lists',
  'movers',
  'meta',
  'cards',
  'matchups',
  'countries',
  'spotlight',
  'calendar',
] as const
export type FeedKind = (typeof FEED_KINDS)[number]

/** What a story can be about: a champion, or one of the small things worth knowing. */
export const CURIOSITY_KINDS = [
  'duel',
  'card',
  'price',
  'unbeaten',
  'country',
  'throwback',
  'sleeper',
] as const
export type CuriosityKind = (typeof CURIOSITY_KINDS)[number]
/** `weekend` opens the champions of one: it is the cover of their highlight. */
export type StoryKind = 'weekend' | 'champion' | CuriosityKind

export type SocialKind = FeedKind | StoryKind

/**
 * `ready` waits for its hour, or for somebody to publish it by hand while no account is
 * connected; `skipped` was turned down by whoever runs the page.
 */
export const SOCIAL_STATES = ['ready', 'published', 'skipped', 'failed'] as const
export type SocialState = (typeof SOCIAL_STATES)[number]

/** The two hours a day the feed gets a post. */
export const FEED_SLOTS = ['midday', 'evening'] as const
export type FeedSlot = (typeof FEED_SLOTS)[number]

/** The hours a day has a story that is not about a champion. */
export const CURIOSITY_SLOTS = ['morning', 'afternoon', 'night'] as const
export type CuriositySlot = (typeof CURIOSITY_SLOTS)[number]
/** When each goes out, in Rome: one written before then waits for it. */
export const CURIOSITY_HOURS: Record<CuriositySlot, number> = {
  morning: 9,
  afternoon: 16,
  night: 21,
}
/** At the weekend the champions have the rest of the day. */
export const WEEKEND_CURIOSITIES: readonly CuriositySlot[] = ['morning']

/**
 * What each day is about, Sunday first as `getUTCDay` counts, and what to fall back on when
 * there is nothing to say: a weekend without tournaments still gets its post. The two hours
 * of a day share no subject, or a quiet day would say the same thing twice. At the weekend
 * the middle of the day belongs to the stories, while the events are being played, and
 * Sunday has no post: Monday tells the weekend whole.
 */
export const SOCIAL_WEEK: readonly Record<FeedSlot, readonly FeedKind[]>[] = [
  { midday: [], evening: [] },
  { midday: ['podium', 'spotlight'], evening: ['winners', 'meta'] },
  { midday: ['movers', 'matchups'], evening: ['lists', 'spotlight'] },
  { midday: ['cards', 'spotlight', 'matchups'], evening: ['meta'] },
  { midday: ['countries', 'cards'], evening: ['matchups', 'spotlight'] },
  { midday: ['calendar', 'cards', 'matchups'], evening: ['spotlight', 'meta'] },
  { midday: [], evening: ['winners', 'spotlight'] },
]

/** Portrait, the tallest Instagram takes from its API for a post. */
export const SOCIAL_WIDTH = 1080
export const SOCIAL_HEIGHT = 1350
/** A story fills a phone. */
export const STORY_HEIGHT = 1920

/** What Instagram accepts in one post through its API. */
export const MOST_SLIDES = 20
export const CAPTION_LIMIT = 2_200
/**
 * Instagram takes fifty publications in twenty-four hours, stories included. Stories stop
 * short of it, so that a weekend with fifty champions never costs the evening its post.
 */
export const STORIES_A_DAY = 42

export type SocialDeck = {
  /** "Mace Windu, Here With Backup", or null where the list was never published. */
  leader: string | null
  base: string | null
  aspect: string
  /** The publisher's picture of the leader, the fullest illustration there is of them. */
  art: string | null
}

/** The cover, and the page's signature: bars as tall as their figure, filled by the leader. */
export type BarsSlide = {
  kind: 'bars'
  title: string
  note: string
  bars: {
    deck: SocialDeck
    value: number
    figure: string
    name: string
    /** The base, where two bars may be the same leader. */
    detail: string | null
  }[]
}

/** The other cover: one strip a deck, with the name of who brought it. */
export type StripsSlide = {
  kind: 'strips'
  title: string
  note: string
  strips: { deck: SocialDeck; name: string; detail: string }[]
}

export type WinnerSlide = {
  kind: 'winner'
  player: string
  deck: SocialDeck
  /** "won the Planetary Qualifier in Hamburg, Germany" */
  feat: string
  figures: Figure[]
}

export type Figure = { value: string; label: string }

export type RowsSlide = {
  kind: 'rows'
  title: string
  note: string
  /** What the figures on the right are, in the order the rows carry them. */
  columns: string[]
  rows: {
    deck: SocialDeck
    name: string
    detail: string
    figures: string[]
    /** Which side of even the last figure is, when its whole margin of error agrees. */
    tone: 'above' | 'below' | null
  }[]
}

/** Only what puts a card in its place in the list and draws its line. */
export type ListedCard = {
  name: string
  quantity: number
  art: string | null
  /** Null when the name matches no printing in the catalog. */
  card: { type: string; arenas: string[]; cost: number | null } | null
  /** How many of the other lists play it, in percent, where hardly any does; else null. */
  playedBy: number | null
}

export type CardsSlide = {
  kind: 'cards'
  title: string
  note: string
  cards: { name: string; art: string; figure: string }[]
}

export type Decklist = {
  deck: SocialDeck
  /** The very card, where the deck's base is an aspect: "Capital City". */
  baseCard: string | null
  main: ListedCard[]
  side: ListedCard[]
  /** The other lists of the same deck; null where they are too few to call a card rare. */
  others: number | null
}

export type ListSlide = Decklist & {
  kind: 'list'
  player: string
  feat: string
  record: string | null
}

export type VersusSlide = {
  kind: 'versus'
  decks: [SocialDeck, SocialDeck]
  /** Whole percentages of the matches played, the first deck's and the second's. */
  rates: [string, string]
  note: string
}

export type SpotlightSlide = {
  kind: 'spotlight'
  deck: SocialDeck
  headline: string
  figures: Figure[]
}

/** What a list plays that the others do not, and what it leaves out that they play. */
export type ChoicesSlide = {
  kind: 'choices'
  title: string
  note: string
  choices: { name: string; art: string; detail: string; figure: Figure; isIn: boolean }[]
}

/** Where to play: a town a line, under the day it plays on. */
export type AgendaSlide = {
  kind: 'agenda'
  title: string
  note: string
  days: { name: string; events: { place: string; detail: string }[] }[]
}

/** Closes a post: what the page is and where the rest of it lives. */
export type ClosingSlide = { kind: 'closing'; title: string; text: string }

/** One champion of one event, with the whole list under their name where it was published. */
export type StoryChampionSlide = Decklist & {
  kind: 'story-champion'
  player: string
  feat: string
  figures: Figure[]
}

/** Which weekend the stories after it are about: "19–20", "December". */
export type StoryWeekendSlide = {
  kind: 'story-weekend'
  title: string
  days: string
  month: string
}

/** Two decks, and which one wins when they meet. */
export type StoryDuelSlide = Omit<VersusSlide, 'kind'> & { kind: 'story-duel'; title: string }

/** One card, large enough to be read, and what is worth knowing of it. */
export type StoryCardSlide = {
  kind: 'story-card'
  title: string
  name: string
  art: string
  figure: Figure
  note: string
}

/** One figure, over the leader it is about. */
export type StoryFactSlide = {
  kind: 'story-fact'
  deck: SocialDeck
  title: string
  value: string
  text: string
  note: string
}

export type FeedSlide =
  | BarsSlide
  | StripsSlide
  | WinnerSlide
  | RowsSlide
  | CardsSlide
  | ListSlide
  | ChoicesSlide
  | VersusSlide
  | SpotlightSlide
  | AgendaSlide
  | ClosingSlide

export type StorySlide =
  StoryWeekendSlide | StoryChampionSlide | StoryDuelSlide | StoryCardSlide | StoryFactSlide

export type SocialSlide = FeedSlide | StorySlide

/** The page speaks English whoever reads it, so these are not in the site's catalogs. */
export const DECK_GROUP_NAMES: Record<GroupKey, string> = {
  ground: 'Ground units',
  space: 'Space units',
  event: 'Events',
  upgrade: 'Upgrades',
  other: 'Other',
}
