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
  { kind: 'closing', title: INVITATIONS[kind].title, text: `${INVITATIONS[kind].text} ${FREE}` },
]

/** A story is one picture about one thing, without a caption. */
export const storyOf = (kind: StoryKind, subject: string, slide: StorySlide): Composed => ({
  kind,
  slides: [slide],
  caption: '',
  subjects: [subject],
})

/** What a caption says: what the post is about, its figures one a line, and a line in Italian. */
export type Words = { opening: string; lines?: string[]; italian: string }

/** The page speaks English, like most of the people who play. */
export function captionOf(kind: FeedKind, { opening, lines = [], italian }: Words): string {
  const written = [
    opening,
    ...(lines.length > 0 ? [lines.join('\n')] : []),
    INVITATIONS[kind].text,
    italian,
    HASHTAGS,
  ].join('\n\n')
  if (written.length <= CAPTION_LIMIT || lines.length === 0) return written

  // A big weekend has more winners than Instagram has room for.
  const isAlreadyCut = lines.at(-1) === CUT_SHORT
  const shorter = lines.slice(0, isAlreadyCut ? -2 : -1)
  return captionOf(kind, { opening, lines: [...shorter, CUT_SHORT], italian })
}

/** The caption up to where it sends people to the site, which is for Instagram alone. */
export function withoutInvitation(caption: string): string {
  const paragraphs = caption.split('\n\n')
  const invitation = paragraphs.findIndex((paragraph) => paragraph.endsWith(LINK_IN_BIO))
  return paragraphs.slice(0, invitation === -1 ? undefined : invitation).join('\n\n')
}

/**
 * One way of saying it, a different one every day and every week: most subjects come back
 * after seven days, and said the same way they look like the same post. Three ways or four.
 */
export const inTurn = <T>(day: IsoDate, ways: T[]): T => ways[dayNumber(day) % ways.length]
const dayNumber = (day: IsoDate) => Date.parse(`${day}T00:00:00Z`) / 86_400_000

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

/**
 * How much of the field a deck is, as the site says it: what somebody sits across from now,
 * not what was registered over a whole set. The scores come in this order.
 */
export const fieldShare = (deck: DeckScore) => percent(deck.metaRelevance)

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

/** For a post about one leader, whose face fills its cover: in `told` while it is still fresh. */
export const faceKey = (leader: string) => `face:${leader}`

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

/** Closes the pictures; the text closes the caption too, so no two kinds end the same way. */
const INVITATIONS: Record<FeedKind, { title: string; text: string }> = {
  winners: {
    title: 'Every deck that won, card by card',
    text: 'All the tournaments are on the site, link in bio.',
  },
  podium: {
    title: 'The whole room is on the site',
    text: 'Every player, every round, every list, link in bio.',
  },
  lists: {
    title: 'Copy any of these lists in one tap',
    text: 'Each of these lists is on the site, link in bio.',
  },
  movers: {
    title: 'See where your deck is going',
    text: 'The trend of every deck is on the site, link in bio.',
  },
  meta: {
    title: 'Is your list ready for the meta?',
    text: 'Paste your list on the site and find out, link in bio.',
  },
  cards: {
    title: 'What should you change in yours?',
    text: 'Paste your list on the site and find out, link in bio.',
  },
  matchups: {
    title: 'Who beats your deck?',
    text: 'Every matchup is on the site, link in bio.',
  },
  countries: {
    title: 'What do they play near you?',
    text: 'Pick your country on the site, link in bio.',
  },
  spotlight: {
    title: 'Would you bring it?',
    text: 'See which cards make this deck win on the site, link in bio.',
  },
  calendar: {
    title: 'Know what you will face',
    text: 'The meta of every country is on the site, link in bio.',
  },
  underdogs: {
    title: 'Got a leader nobody plays?',
    text: 'See who made it work on the site, link in bio.',
  },
  journey: {
    title: 'Follow anybody, round by round',
    text: 'Every match of every event is on the site, link in bio.',
  },
  preview: {
    title: 'What are you bringing?',
    text: 'Try your list against this field on the site, link in bio.',
  },
  room: {
    title: 'How did your deck do?',
    text: 'Every player and every list is on the site, link in bio.',
  },
  record: {
    title: 'What is your record worth?',
    text: 'Every event, round by round, is on the site, link in bio.',
  },
  roundone: {
    title: 'It is never over after round one',
    text: 'Every match of every event is on the site, link in bio.',
  },
  sides: {
    title: 'Which side are you on?',
    text: 'See how your leader is doing on the site, link in bio.',
  },
  pilots: {
    title: 'Find yourself',
    text: 'Every player has a page on the site, link in bio.',
  },
  techs: {
    title: 'What is your secret card?',
    text: 'See who else plays these on the site, link in bio.',
  },
  budget: {
    title: 'What would yours cost?',
    text: 'Paste a list on the site and see what you miss, link in bio.',
  },
  sideboards: {
    title: 'Is your sideboard ready?',
    text: 'See what each deck keeps in it on the site, link in bio.',
  },
  eternal: {
    title: 'Every card, every set',
    text: 'The whole Eternal meta is on the site, link in bio.',
  },
  bases: {
    title: 'Which base is yours?',
    text: 'Compare any two decks on the site, link in bio.',
  },
  trajectory: {
    title: 'Where is your deck going?',
    text: 'The trend of every deck is on the site, link in bio.',
  },
  yearago: {
    title: 'Do you miss them?',
    text: 'Every set ever played is on the site, link in bio.',
  },
  artist: {
    title: 'Who drew your favourite?',
    text: 'Search the whole catalog on the site, link in bio.',
  },
  quiz: {
    title: 'Did you get it?',
    text: 'Study every deck on the site, link in bio.',
  },
  year: {
    title: 'See you in the next one',
    text: 'The whole year is on the site, link in bio.',
  },
}

export const CUT_SHORT = 'And more in the pictures'
const FREE = 'Free, no account needed.'
const LINK_IN_BIO = 'link in bio.'
const HASHTAGS = '#starwarsunlimited #swu #swutcg #starwarstcg #tcg'
