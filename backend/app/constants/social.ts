import type { GroupKey } from '#constants/deck_groups'
import type { MatchResult } from '#constants/matches'
import type { PriceSource } from '#constants/prices'

/**
 * What goes on the Instagram page: what each day talks about and what its pictures hold.
 *
 * The backend writes a post down as slides of plain figures and the frontend draws them,
 * so a picture asked for twice - by whoever previews it and by Instagram itself - says the
 * same thing even if an import ran in between.
 */
export const SOCIAL_PLACES = ['feed', 'story'] as const
export type SocialPlace = (typeof SOCIAL_PLACES)[number]

/** Whose prices the posts tell: a picture cannot ask who looks at it, and the site is European. */
export const POSTS_MARKET: PriceSource = 'cardmarket'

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
  'underdogs',
  'journey',
  'preview',
  'room',
  'record',
  'roundone',
  'sides',
  'pilots',
  'techs',
  'budget',
  'sideboards',
  'eternal',
  'bases',
  'trajectory',
  'yearago',
  'artist',
  'quiz',
  'year',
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
  'underdog',
  'nemesis',
  'comeback',
  'tech',
  'odds',
  'cheap',
  'copies',
  'rivals',
  'reveal',
  'pilot',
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

/** The three hours a day the feed gets a post. */
export const FEED_SLOTS = ['midday', 'afternoon', 'evening'] as const
export type FeedSlot = (typeof FEED_SLOTS)[number]

/** The hours a day has a story that is not about a champion. */
export const CURIOSITY_SLOTS = ['morning', 'noon', 'afternoon', 'dusk', 'night'] as const
export type CuriositySlot = (typeof CURIOSITY_SLOTS)[number]
/** When each goes out, in Rome: one written before then waits for it. */
export const CURIOSITY_HOURS: Record<CuriositySlot, number> = {
  morning: 9,
  noon: 12,
  afternoon: 16,
  dusk: 19,
  night: 22,
}
/** At the weekend the champions have the rest of the day. */
export const WEEKEND_CURIOSITIES: readonly CuriositySlot[] = ['morning', 'noon', 'afternoon']

/**
 * What each day is about, Sunday first as `getUTCDay` counts, and what to fall back on when
 * there is nothing to say: a weekend without tournaments still gets its posts. The hours of
 * a day share no subject, or a quiet day would say the same thing twice.
 *
 * Midday and evening follow the tournaments. The afternoon, and the weekend while the events
 * are being played, belong mostly to what does not need last weekend's results: what a record
 * is worth, a deck to guess, how a year ago looked. Saturday's winners wait for the evening.
 *
 * Two hours in a row are never two covers made the same way - faces as bars, a grid of cards,
 * one leader alone - because on the page they stand side by side; `social/covers.ts` moves on
 * to the next subject when what is written already would make them alike.
 *
 * `preview` and `room` speak only around a big event, so its weeks change shape by
 * themselves: Friday says what to expect there, Tuesday who got through and Wednesday how it
 * was won. How long a subject rests after it was told is in the composer.
 */
export const SOCIAL_WEEK: readonly Record<FeedSlot, readonly FeedKind[]>[] = [
  {
    midday: ['quiz'],
    afternoon: ['sides', 'yearago', 'bases'],
    evening: ['artist', 'trajectory', 'matchups'],
  },
  {
    midday: ['podium', 'spotlight'],
    afternoon: ['budget', 'bases'],
    evening: ['winners', 'meta', 'quiz'],
  },
  {
    midday: ['room', 'techs', 'matchups'],
    afternoon: ['movers', 'trajectory', 'quiz'],
    evening: ['lists', 'spotlight', 'bases', 'artist'],
  },
  {
    midday: ['journey', 'cards', 'spotlight', 'matchups'],
    afternoon: ['sideboards', 'artist', 'bases'],
    evening: ['underdogs', 'meta', 'movers', 'quiz'],
  },
  {
    midday: ['matchups', 'meta', 'quiz'],
    afternoon: ['trajectory', 'bases', 'eternal'],
    evening: ['cards', 'spotlight', 'artist'],
  },
  {
    midday: ['preview', 'calendar', 'matchups', 'cards'],
    afternoon: ['countries', 'bases', 'quiz'],
    evening: ['spotlight', 'meta', 'movers', 'artist'],
  },
  {
    midday: ['record', 'roundone', 'quiz'],
    afternoon: ['pilots', 'eternal', 'artist'],
    evening: ['winners', 'spotlight', 'trajectory', 'matchups'],
  },
]

/**
 * The last days of the year look back at it, a chapter a day at midday, whatever the weekday:
 * nobody plays between Christmas and New Year, and everybody has time to read.
 */
export const YEAR_CHAPTERS = {
  '12-28': 'leaders',
  '12-29': 'players',
  '12-30': 'events',
  '12-31': 'numbers',
} as const
export type YearChapter = (typeof YEAR_CHAPTERS)[keyof typeof YEAR_CHAPTERS]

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
 * short of it, so that a weekend with fifty champions never costs a day its posts.
 */
export const STORIES_A_DAY = 42
export const PUBLICATIONS_A_DAY = 50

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
  /** Whole percentages of the games played, the first deck's and the second's. */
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

/** The matches of one event as they were played, with who sat across the table. */
export type JourneySlide = {
  kind: 'journey'
  title: string
  note: string
  matches: {
    /** "R3", or "QF" once the bracket starts. */
    round: string
    deck: SocialDeck
    opponent: string
    detail: string
    result: MatchResult
    /** "2–1", or null for a draw, whose games say nothing. */
    score: string | null
  }[]
}

/** How often something happens, a bar a case: nobody's face is on it, so the figures are. */
export type LadderSlide = {
  kind: 'ladder'
  title: string
  note: string
  steps: { label: string; detail: string; percentage: number; figure: string }[]
}

/** One figure large enough to stop a thumb, and what it means. */
export type NumberSlide = {
  kind: 'number'
  title: string
  value: string
  text: string
  note: string
}

/** A few large figures, one under the other. */
export type TallySlide = { kind: 'tally'; title: string; note: string; figures: Figure[] }

/** The two halves of the galaxy, a leader each, and the same figures for both. */
export type SidesSlide = {
  kind: 'sides'
  title: string
  note: string
  sides: [Side, Side]
  /** What each figure of the two sides is, in their order. */
  labels: string[]
}
export type Side = { name: string; deck: SocialDeck; figures: string[] }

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

/** One figure that is about no leader in particular. */
export type StoryNumberSlide = Omit<NumberSlide, 'kind'> & { kind: 'story-number' }

export type FeedSlide =
  | BarsSlide
  | StripsSlide
  | WinnerSlide
  | RowsSlide
  | CardsSlide
  | ListSlide
  | ChoicesSlide
  | JourneySlide
  | LadderSlide
  | NumberSlide
  | TallySlide
  | SidesSlide
  | VersusSlide
  | SpotlightSlide
  | AgendaSlide
  | ClosingSlide

export type StorySlide =
  | StoryWeekendSlide
  | StoryChampionSlide
  | StoryDuelSlide
  | StoryCardSlide
  | StoryFactSlide
  | StoryNumberSlide

export type SocialSlide = FeedSlide | StorySlide

/** The page speaks English whoever reads it, so these are not in the site's catalogs. */
export const DECK_GROUP_NAMES: Record<GroupKey, string> = {
  ground: 'Ground units',
  space: 'Space units',
  event: 'Events',
  upgrade: 'Upgrades',
  other: 'Other',
}
