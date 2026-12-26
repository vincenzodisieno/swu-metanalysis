import EventPosts from '#managers/social/event_posts'
import MetaPosts from '#managers/social/meta_posts'
import SocialSources from '#managers/social/sources'
import Stories from '#managers/social/stories'
import { weekdayOf, type Composed } from '#managers/social/words'
import localeService from '#services/locale_service'
import { CARD_BASE_LOCALE } from '#constants/cards'
import { SOCIAL_WEEK, type FeedKind, type FeedSlot, type SocialKind } from '#constants/social'
import type { IsoDate } from '#constants/weeks'

/**
 * Writes what goes on the Instagram page out of the figures the site already has. `told` is
 * always what the recent weeks were about; null means there is nothing worth saying.
 */
export default class SocialComposer {
  private sources = new SocialSources()
  private events = new EventPosts(this.sources)
  private decks = new MetaPosts(this.sources)
  private stories = new Stories(this.sources)

  /** The first subject of that hour that has something to say. */
  post(day: IsoDate, slot: FeedSlot, told: ReadonlySet<string>): Promise<Composed | null> {
    return inEnglish(() => this.firstPost(day, slot, told))
  }

  championStories(from: IsoDate, to: IsoDate, told: ReadonlySet<string>): Promise<Composed[]> {
    return inEnglish(() => this.stories.champions(from, to, told))
  }

  curiosity(
    day: IsoDate,
    told: ReadonlySet<string>,
    recent: SocialKind[]
  ): Promise<Composed | null> {
    return inEnglish(() => this.stories.curiosity(day, told, recent))
  }

  private async firstPost(
    day: IsoDate,
    slot: FeedSlot,
    told: ReadonlySet<string>
  ): Promise<Composed | null> {
    for (const kind of SOCIAL_WEEK[weekdayOf(day)][slot]) {
      const post = await this.postAbout(kind, day, told)
      if (post) return post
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
    if (kind === 'movers') return this.decks.movers(day)
    if (kind === 'meta') return this.decks.meta(day)
    if (kind === 'cards') return this.decks.cards(day, told)
    if (kind === 'matchups') return this.decks.matchups(day, told)
    if (kind === 'countries') return this.decks.countries(day)
    return this.decks.spotlight(day, told)
  }
}

/** The cards are named in the page's language, not in that of whoever asked for the post. */
const inEnglish = async <T>(work: () => Promise<T>): Promise<T> =>
  localeService.runWithLocale(CARD_BASE_LOCALE, work)
