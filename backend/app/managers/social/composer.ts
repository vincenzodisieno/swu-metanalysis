import AnglePosts from '#managers/social/angle_posts'
import BigEventPosts from '#managers/social/big_event_posts'
import CardPosts from '#managers/social/card_posts'
import { looksLikeAnother, withFaces, type Around } from '#managers/social/covers'
import EventPosts from '#managers/social/event_posts'
import MetaPosts from '#managers/social/meta_posts'
import OddsPosts from '#managers/social/odds_posts'
import PeoplePosts from '#managers/social/people_posts'
import SocialSources from '#managers/social/sources'
import Stories from '#managers/social/stories'
import Tales from '#managers/social/tales'
import { weekKey, weekdayOf, type Composed } from '#managers/social/words'
import YearPosts, { chapterOf } from '#managers/social/year_posts'
import localeService from '#services/locale_service'
import { CARD_BASE_LOCALE } from '#constants/cards'
import { SOCIAL_WEEK, type FeedKind, type FeedSlot, type SocialKind } from '#constants/social'
import type { IsoDate } from '#constants/weeks'

/**
 * Writes what goes on the Instagram page out of the figures the site already has. `told` is
 * always what the weeks around were about, `around` what is on the page next to it; null
 * means there is nothing worth saying.
 */
export default class SocialComposer {
  private sources = new SocialSources()
  private events = new EventPosts(this.sources)
  private bigEvents = new BigEventPosts(this.sources)
  private tales = new Tales(this.sources)
  private decks = new MetaPosts(this.sources)
  private angles = new AnglePosts(this.sources)
  private cards = new CardPosts(this.sources)
  private odds = new OddsPosts()
  private people = new PeoplePosts(this.sources)
  private year = new YearPosts(this.sources, this.people)
  private stories = new Stories(this.sources, this.cards, this.odds, this.people)

  /**
   * The first subject of that hour that has something to say and does not look like the posts
   * next to it. When they all do, the first one: an hour is better said again than left empty.
   */
  post(
    day: IsoDate,
    slot: FeedSlot,
    told: ReadonlySet<string>,
    around: Around
  ): Promise<Composed | null> {
    return inEnglish(async () => {
      const fresh = await this.firstPost(day, slot, withFaces(told, around), around)
      return fresh ?? this.firstPost(day, slot, told)
    })
  }

  championStories(from: IsoDate, to: IsoDate, told: ReadonlySet<string>): Promise<Composed[]> {
    return inEnglish(() => this.stories.champions(from, to, told))
  }

  curiosity(
    day: IsoDate,
    told: ReadonlySet<string>,
    around: Around,
    recent: SocialKind[]
  ): Promise<Composed | null> {
    return inEnglish(() => this.stories.curiosity(day, withFaces(told, around), recent))
  }

  private async firstPost(
    day: IsoDate,
    slot: FeedSlot,
    told: ReadonlySet<string>,
    around?: Around
  ): Promise<Composed | null> {
    for (const kind of [...subjectsOf(day, slot), ...ANY_DAY]) {
      if (isResting(kind, day, told)) continue
      const post = await this.postAbout(kind, day, told)
      if (!post || (around && looksLikeAnother(post, around))) continue
      return { ...post, subjects: [...post.subjects, kind, weekKey(kind, day)] }
    }
    return null
  }

  private postAbout(
    kind: FeedKind,
    day: IsoDate,
    told: ReadonlySet<string>
  ): Promise<Composed | null> {
    if (kind === 'winners') return this.events.winners(day, told)
    if (kind === 'podium') return this.events.podium(day)
    if (kind === 'lists') return this.events.lists(day)
    if (kind === 'calendar') return this.events.calendar(day)
    if (kind === 'preview') return this.bigEvents.preview(day)
    if (kind === 'room') return this.bigEvents.room(day)
    if (kind === 'underdogs') return this.tales.underdogs(day, told)
    if (kind === 'journey') return this.tales.journey(day, told)
    if (kind === 'movers') return this.decks.movers(day)
    if (kind === 'meta') return this.decks.meta(day)
    if (kind === 'cards') return this.decks.cards(day, told)
    if (kind === 'matchups') return this.decks.matchups(day, told)
    if (kind === 'countries') return this.decks.countries(day, told)
    if (kind === 'record') return this.odds.record(day)
    if (kind === 'roundone') return this.odds.roundOne(day)
    if (kind === 'sides') return this.angles.sides(day)
    if (kind === 'bases') return this.angles.bases(day, told)
    if (kind === 'trajectory') return this.angles.trajectory(day, told)
    if (kind === 'yearago') return this.angles.yearAgo(day)
    if (kind === 'eternal') return this.angles.eternal(day)
    if (kind === 'pilots') return this.people.pilots(day)
    if (kind === 'techs') return this.cards.techs(day)
    if (kind === 'budget') return this.cards.budget(day)
    if (kind === 'sideboards') return this.cards.sideboards(day)
    if (kind === 'artist') return this.cards.artist(day, told)
    if (kind === 'quiz') return this.cards.quiz(day, told)
    if (kind === 'year') return this.year.chapter(day)
    return this.decks.spotlight(day, told)
  }
}

/** The year that is ending comes before what the weekday would say. */
const subjectsOf = (day: IsoDate, slot: FeedSlot): readonly FeedKind[] =>
  slot === 'midday' && chapterOf(day)
    ? ['year', ...SOCIAL_WEEK[weekdayOf(day)][slot]]
    : SOCIAL_WEEK[weekdayOf(day)][slot]

/** `told` holds four weeks each way: what is in it at all is less than a month away. */
const isResting = (kind: FeedKind, day: IsoDate, told: ReadonlySet<string>) =>
  (ONCE_A_WEEK.includes(kind) && told.has(weekKey(kind, day))) ||
  (ONCE_A_MONTH.includes(kind) && told.has(kind))

/**
 * For an hour whose own subjects would all look like something already there. The last ones
 * always have something to say, and that is how they ended up out every other day.
 */
const ANY_DAY: FeedKind[] = [
  'matchups',
  'cards',
  'bases',
  'spotlight',
  'trajectory',
  'countries',
  'sideboards',
  'eternal',
  'meta',
  'quiz',
  'artist',
]

/** About no deck in particular, so a second one in a few days would say the same again. */
const ONCE_A_WEEK: FeedKind[] = ['meta', 'movers', 'countries']
/** Read over a whole set, or a whole year: they barely move in a week. */
const ONCE_A_MONTH: FeedKind[] = [
  'record',
  'roundone',
  'sides',
  'pilots',
  'sideboards',
  'eternal',
  'yearago',
]

/** The cards are named in the page's language, not in that of whoever asked for the post. */
const inEnglish = async <T>(work: () => Promise<T>): Promise<T> =>
  localeService.runWithLocale(CARD_BASE_LOCALE, work)
