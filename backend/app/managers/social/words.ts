import type { DeckScore } from '#managers/meta_manager'
import {
  CAPTION_LIMIT,
  MOST_SLIDES,
  type FeedKind,
  type FeedSlide,
  type SocialDeck,
  type SocialKind,
  type SocialSlide,
} from '#constants/social'
import type { IsoDate } from '#constants/weeks'

/** A post, or a story, before it is kept. */
export type Composed = {
  kind: SocialKind
  slides: SocialSlide[]
  /** Instagram shows none on a story, so a story has none. */
  caption: string
  /** The entries and decks it is about, so that the next ones talk about others. */
  subjects: string[]
}

/** The last slide says what to do next, and never costs a slide that tells something. */
export const closed = (slides: FeedSlide[], kind: FeedKind): FeedSlide[] => [
  ...slides.slice(0, MOST_SLIDES - 1),
  { kind: 'closing', ...INVITATIONS[kind] },
]

/** The page speaks English, like most of the people who play, with a line in Italian at the end. */
export function captionOf(opening: string, lines: string[], italian: string): string {
  const written = captionWith(opening, lines, italian)
  if (written.length <= CAPTION_LIMIT || lines.length === 0) return written

  // A big weekend has more winners than Instagram has room for.
  const isAlreadyCut = lines.at(-1) === CUT_SHORT
  const shorter = lines.slice(0, isAlreadyCut ? -2 : -1)
  return captionOf(opening, [...shorter, CUT_SHORT], italian)
}

const captionWith = (opening: string, lines: string[], italian: string) =>
  [
    opening,
    ...(lines.length > 0 ? [lines.join('\n')] : []),
    'Every deck, list and matchup is on the site, link in bio.',
    italian,
    'Unofficial fan project, not affiliated with Lucasfilm or Fantasy Flight Games.',
    HASHTAGS,
  ].join('\n\n')

export const deckName = ({ leader, base }: Pick<SocialDeck, 'leader' | 'base'>) =>
  leader === null ? 'deck not published' : `${shortName(leader)} ${base}`

/** "Mace Windu", which is what people call the deck. */
export const shortName = (leader: string) => leader.split(',')[0]

/** Lists write "Arvel Skeen | Win and Walk Away". */
export const listedName = (name: string) => name.replace(' | ', ', ')

/** The import writes `Unknown` for a list the organizer never published. */
export function socialDeck(
  deck: { leader: string; base: string; aspect: string | null },
  art: Map<string, string>
): SocialDeck {
  if (deck.leader === 'Unknown') return { leader: null, base: null, aspect: '', art: null }
  return {
    leader: deck.leader,
    base: deck.base,
    aspect: deck.aspect ?? '',
    art: art.get(deck.leader) ?? null,
  }
}

export const toneOf = ({ band }: DeckScore) => (band === 'above' || band === 'below' ? band : null)

export const byShare = (scores: DeckScore[]) =>
  [...scores].sort((a, b) => b.metaPercentage - a.metaPercentage)

export const percent = (value: number) => `${value.toFixed(1)}%`
export const points = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}`
export const count = (value: number) => value.toLocaleString('en')

export function ordinal(rank: number): string {
  if (rank === 1) return '1st'
  if (rank === 2) return '2nd'
  if (rank === 3) return '3rd'
  return `${rank}th`
}

export const weekdayOf = (day: IsoDate) => new Date(`${day}T00:00:00Z`).getUTCDay()
export const weekdayName = (day: IsoDate) => WEEKDAY_NAMES[weekdayOf(day)]

export function daysAfter(day: IsoDate, days: number): IsoDate {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const dayOfMonth = (day: IsoDate) => Number(day.slice(-2))
export const monthName = (day: IsoDate) =>
  new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`)
  )

/** "Saturday, January 9" */
export const longDate = (day: IsoDate) =>
  new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`))

/** Pages as full as each other: ten rows are two fives, not an eight and a two. */
export function evenly<T>(items: T[], mostPerPage: number): T[][] {
  const perPage = Math.ceil(items.length / Math.ceil(items.length / mostPerPage))
  const pages: T[][] = []
  for (let start = 0; start < items.length; start += perPage) {
    pages.push(items.slice(start, start + perPage))
  }
  return pages
}

/** Fewer than this and a cover or a table is mostly empty. */
export const FEWEST_COVERED = 3
export const BARS = 5
export const ROWS = 8

export const SUNDAY = 0
export const SATURDAY = 6
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const INVITATIONS: Record<FeedKind, { title: string; text: string }> = {
  winners: {
    title: 'Every deck that won, card by card',
    text: 'All the tournaments are on the site, link in bio. Free, no account needed.',
  },
  podium: {
    title: 'The whole room is on the site',
    text: 'Every player, every round, every list, link in bio. Free, no account needed.',
  },
  lists: {
    title: 'Copy any of these lists in one tap',
    text: 'They are on the site, link in bio. Free, no account needed.',
  },
  movers: {
    title: 'See where your deck is going',
    text: 'The trend of every deck is on the site, link in bio. Free, no account needed.',
  },
  meta: {
    title: 'Is your list ready for the meta?',
    text: 'Paste it on the site and find out, link in bio. Free, no account needed.',
  },
  cards: {
    title: 'What should you change in yours?',
    text: 'Paste your list on the site and find out, link in bio. Free, no account needed.',
  },
  matchups: {
    title: 'Who beats your deck?',
    text: 'Every matchup is on the site, link in bio. Free, no account needed.',
  },
  countries: {
    title: 'What do they play near you?',
    text: 'Pick your country on the site, link in bio. Free, no account needed.',
  },
  spotlight: {
    title: 'Would you bring it?',
    text: 'See which cards make it win on the site, link in bio. Free, no account needed.',
  },
  calendar: {
    title: 'Know what you will face',
    text: 'The meta of every country is on the site, link in bio. Free, no account needed.',
  },
}

const CUT_SHORT = 'And more in the pictures'
const HASHTAGS = '#starwarsunlimited #swu #swutcg #starwarstcg #tcg'
