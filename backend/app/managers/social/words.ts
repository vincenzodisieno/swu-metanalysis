import type { DeckScore } from '#managers/meta_manager'
import { PRICE_SOURCE_CURRENCY } from '#constants/prices'
import {
  CAPTION_LIMIT,
  MOST_SLIDES,
  POSTS_MARKET,
  type FeedKind,
  type FeedSlide,
  type RowsSlide,
  type SocialDeck,
  type SocialKind,
  type SocialSlide,
  type StoryKind,
  type StorySlide,
} from '#constants/social'
import { weekStart, type IsoDate } from '#constants/weeks'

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

/** A story is one picture about one thing, without a caption. */
export const storyOf = (kind: StoryKind, subject: string, slide: StorySlide): Composed => ({
  kind,
  slides: [slide],
  caption: '',
  subjects: [subject],
})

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
    LINK_IN_BIO,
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

/** A leader whatever the base: of the colour people play it in the most. */
export const leaderAlone = (
  { leader, aspect }: { leader: string; aspect: string | null },
  art: Map<string, string>
): SocialDeck => ({ leader, base: null, aspect: aspect ?? '', art: art.get(leader) ?? null })

export const toneOf = ({ band }: DeckScore) => (band === 'above' || band === 'below' ? band : null)

/** From the most played now: a deck everybody left weeks ago is not what people will meet. */
export const byShare = (scores: DeckScore[]) =>
  [...scores].sort((a, b) => b.recentPercentage - a.recentPercentage)

/** One deck of a table, its last figure coloured where its margin of error agrees. */
export const deckRow = (
  score: DeckScore,
  figures: string[],
  art: Map<string, string>
): RowsSlide['rows'][number] => ({
  deck: socialDeck(score, art),
  name: shortName(score.leader),
  detail: score.base,
  figures,
  tone: toneOf(score),
})

export const percent = (value: number) => `${value.toFixed(1)}%`
export const points = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}`
export const count = (value: number) => value.toLocaleString('en')
export const wholePercent = (part: number, whole: number) =>
  `${Math.round((part / Math.max(whole, 1)) * 100)}%`
/** "1 in 8" */
export const oneIn = (part: number, whole: number) => `1 in ${Math.round(whole / part)}`

/** "€178" for a whole list, where the cents say nothing, "€1.46" for one card. */
export const listPrice = (price: number) => moneyOf(price, 0)
export const cardPrice = (price: number) => moneyOf(price, 2)

const moneyOf = (price: number, digits: number) =>
  new Intl.NumberFormat('en', {
    style: 'currency',
    currency: PRICE_SOURCE_CURRENCY[POSTS_MARKET],
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(price)

/** "1st", "22nd", and "11th" all the same. */
export function ordinal(rank: number): string {
  const isTeen = Math.floor(rank / 10) % 10 === 1
  const ending = isTeen ? undefined : ENDINGS[rank % 10]
  return `${rank}${ending ?? 'th'}`
}
const ENDINGS: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' }

/** For a subject that rests after it was told: the week it was told in. */
export const weekKey = (kind: FeedKind, day: IsoDate) => `${kind}:${weekStart(day)}`

export const isWeekend = (day: IsoDate) => [SATURDAY, SUNDAY].includes(weekdayOf(day))
export const weekdayOf = (day: IsoDate) => new Date(`${day}T00:00:00Z`).getUTCDay()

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

/** "Dec 19" */
export const shortDate = (day: IsoDate) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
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
export const STRIPS = 6

/** Short of a year by a day, so that a Saturday is told of a Saturday. */
export const aYearBefore = (day: IsoDate) => daysAfter(day, -364)

export const SUNDAY = 0
export const SATURDAY = 6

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
  underdogs: {
    title: 'Got a leader nobody plays?',
    text: 'See who made it work on the site, link in bio. Free, no account needed.',
  },
  journey: {
    title: 'Follow anybody, round by round',
    text: 'Every match of every event is on the site, link in bio. Free, no account needed.',
  },
  preview: {
    title: 'What are you bringing?',
    text: 'Try your list against this field on the site, link in bio. Free, no account needed.',
  },
  room: {
    title: 'How did your deck do?',
    text: 'Every player and every list is on the site, link in bio. Free, no account needed.',
  },
  record: {
    title: 'What is your record worth?',
    text: 'Every event, round by round, is on the site, link in bio. Free, no account needed.',
  },
  roundone: {
    title: 'It is never over after round one',
    text: 'Every match of every event is on the site, link in bio. Free, no account needed.',
  },
  sides: {
    title: 'Which side are you on?',
    text: 'See how your leader is doing on the site, link in bio. Free, no account needed.',
  },
  pilots: {
    title: 'Find yourself',
    text: 'Every player has a page on the site, link in bio. Free, no account needed.',
  },
  techs: {
    title: 'What is your secret card?',
    text: 'See who else plays it on the site, link in bio. Free, no account needed.',
  },
  budget: {
    title: 'What would yours cost?',
    text: 'Paste a list on the site and see what you miss, link in bio. Free, no account needed.',
  },
  sideboards: {
    title: 'Is your sideboard ready?',
    text: 'See what each deck keeps in it on the site, link in bio. Free, no account needed.',
  },
  eternal: {
    title: 'Every card, every set',
    text: 'The whole Eternal meta is on the site, link in bio. Free, no account needed.',
  },
  bases: {
    title: 'Which base is yours?',
    text: 'Compare any two decks on the site, link in bio. Free, no account needed.',
  },
  trajectory: {
    title: 'Where is your deck going?',
    text: 'The trend of every deck is on the site, link in bio. Free, no account needed.',
  },
  yearago: {
    title: 'Do you miss them?',
    text: 'Every set ever played is on the site, link in bio. Free, no account needed.',
  },
  artist: {
    title: 'Who drew your favourite?',
    text: 'Search the whole catalog on the site, link in bio. Free, no account needed.',
  },
  quiz: {
    title: 'Did you get it?',
    text: 'Study every deck on the site, link in bio. Free, no account needed.',
  },
  year: {
    title: 'See you in the next one',
    text: 'The whole year is on the site, link in bio. Free, no account needed.',
  },
}

export const CUT_SHORT = 'And more in the pictures'
/** What comes after it is for Instagram alone. */
export const LINK_IN_BIO = 'Every deck, list and matchup is on the site, link in bio.'
const HASHTAGS = '#starwarsunlimited #swu #swutcg #starwarstcg #tcg'
