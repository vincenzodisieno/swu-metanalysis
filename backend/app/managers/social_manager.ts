import { randomBytes } from 'node:crypto'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import SocialPost from '#models/social_post'
import SocialAccounts from '#managers/social/accounts'
import SocialComposer from '#managers/social/composer'
import { daysAfter, type Composed } from '#managers/social/words'
import { siteUrl } from '#services/site_url'
import transactionService from '#services/transaction_service'
import { answerSocialPostValidator, composeSocialPostValidator } from '#validators/social'
import {
  FEED_SLOTS,
  STORIES_A_DAY,
  type CuriositySlot,
  type FeedSlot,
  type SocialKind,
  type SocialPlace,
  type SocialSlide,
  type SocialState,
  type StoryKind,
} from '#constants/social'
import { isIsoDate, type IsoDate } from '#constants/weeks'

/** A post, or a story, as whoever runs the page sees it. */
export type SocialPostSummary = {
  id: number
  day: IsoDate
  /** The hour of the day it belongs to, or the champion a story is about. */
  slot: string
  kind: SocialKind
  state: SocialState
  /** Who or what a story shows. Null for a post, which its kind describes. */
  about: string | null
  caption: string
  /** Where its pictures are, in the order Instagram shows them. */
  pictures: string[]
  error: string | null
  permalink: string | null
  publishedAt: string | null
}

export type SocialPage = {
  /** Null until somebody connects one: posts are written all the same, to be put out by hand. */
  account: { username: string; expiresAt: string } | null
  posts: SocialPostSummary[]
  stories: SocialPostSummary[]
}

/** Writes down what goes on the Instagram page, and remembers what went out. */
export default class SocialManager {
  private composer = new SocialComposer()

  async page(): Promise<SocialPage> {
    const posts = await this.at('feed').orderBy('day', 'desc').orderBy('slot').limit(POSTS_SHOWN)
    const stories = await this.at('story').orderBy('id', 'desc').limit(STORIES_SHOWN)
    return {
      account: await new SocialAccounts().current(),
      posts: posts.map(summaryOf),
      stories: stories.map(summaryOf),
    }
  }

  /** The post of an hour, written the first time it is asked for. Null with nothing to say. */
  async preparePost(day: IsoDate, slot: FeedSlot): Promise<SocialPost | null> {
    const written = await this.at('feed').where({ day, slot }).first()
    if (written) return written

    const composed = await this.composer.post(day, slot, await this.toldBy('feed', day, slot))
    return composed && this.save(new SocialPost(), { day, place: 'feed', slot }, composed)
  }

  /** Written again with the figures of now, under a new address: Instagram keeps the old one. */
  async rewrite(payload: unknown): Promise<void> {
    const { day, slot } = await composeSocialPostValidator.validate(payload)
    if (!isIsoDate(day)) {
      throw new Exception(`${day} is not a day`, { status: 422, code: 'E_NOT_A_DAY' })
    }
    for (const hour of slot ? [slot] : FEED_SLOTS) await this.rewriteAt(day, hour)
  }

  private async rewriteAt(day: IsoDate, slot: FeedSlot): Promise<void> {
    const written = await this.at('feed').where({ day, slot }).first()
    if (written?.state === 'published') return

    const composed = await this.composer.post(day, slot, await this.toldBy('feed', day, slot))
    if (composed) {
      await this.save(written ?? new SocialPost(), { day, place: 'feed', slot }, composed)
    }
  }

  /**
   * A story for every champion who has none yet, and one that opens their weekend. The days
   * before are asked again unless told otherwise, because melee fills in late.
   */
  async prepareChampions(
    day: IsoDate,
    since: IsoDate = daysAfter(day, -DAYS_CAUGHT_UP)
  ): Promise<SocialPost[]> {
    const told = await this.toldBy('story', day)
    const composed = await this.composer.championStories(since, day, told)
    const stories: SocialPost[] = []
    for (const story of composed) {
      const [slot] = story.subjects
      stories.push(await this.save(new SocialPost(), { day, place: 'story', slot }, story))
    }
    return stories
  }

  async prepareCuriosity(day: IsoDate, slot: CuriositySlot): Promise<SocialPost | null> {
    const written = await this.at('story').where({ day, slot }).first()
    if (written) return written

    const before = await this.at('story')
      .where('day', '<=', day)
      .orderBy('id', 'desc')
      .limit(STORIES_SHOWN)
    const composed = await this.composer.curiosity(
      day,
      await this.toldBy('story', day),
      before.map((story) => story.kind)
    )
    return composed && this.save(new SocialPost(), { day, place: 'story', slot }, composed)
  }

  /**
   * Older than yesterday a story is no longer news: an account connected today does not put
   * out the champions of a month.
   */
  storiesToPublish(day: IsoDate): Promise<SocialPost[]> {
    return this.waitingStories(daysAfter(day, -1), day)
  }

  /** The champions of days that are over, each weekend after the story that opens it. */
  championsToPublish(from: IsoDate, to: IsoDate): Promise<SocialPost[]> {
    return this.waitingStories(from, to, ['weekend', 'champion'])
  }

  /** What still has to go out, in the order it was written and within what a day allows. */
  private async waitingStories(
    from: IsoDate,
    to: IsoDate,
    kinds?: StoryKind[]
  ): Promise<SocialPost[]> {
    const out = await this.at('story')
      .where('state', 'published')
      .where('publishedAt', '>', DateTime.now().minus({ hours: 24 }).toSQL())
    const room = STORIES_A_DAY - out.length
    if (room <= 0) return []

    return this.at('story')
      .whereIn('state', ['ready', 'failed'])
      .whereBetween('day', [from, to])
      .if(kinds, (query) => query.whereIn('kind', kinds!))
      .orderBy('id')
      .limit(room)
  }

  async answer(id: number | string, payload: unknown): Promise<void> {
    const { state, caption } = await answerSocialPostValidator.validate(payload)
    const post = await this.find(id)
    if (caption) post.caption = caption
    if (state) {
      post.state = state
      post.error = null
      post.publishedAt = state === 'published' ? DateTime.now() : null
    }
    await post.save()
  }

  /** Kept before it is published: a run tried again asks Instagram whether it went out. */
  async rememberContainer(id: number, containerId: string): Promise<void> {
    const post = await this.find(id)
    await post.merge({ containerId }).save()
  }

  async markPublished(id: number, permalink: string | null): Promise<void> {
    const post = await this.find(id)
    await post
      .merge({ state: 'published', error: null, permalink, publishedAt: DateTime.now() })
      .save()
  }

  async markFailed(id: number, error: string): Promise<void> {
    const post = await this.find(id)
    await post.merge({ state: 'failed', error }).save()
  }

  find(id: number | string): Promise<SocialPost> {
    return SocialPost.findOrFail(Number(id), { client: transactionService.getTransaction() })
  }

  /** What a picture is drawn from. The key is the only way in, so it says nothing else. */
  async slides(key: string): Promise<SocialSlide[]> {
    const post = await SocialPost.findByOrFail('key', key, {
      client: transactionService.getTransaction(),
    })
    return post.slides
  }

  private async save(
    post: SocialPost,
    where: { day: IsoDate; place: SocialPlace; slot: string },
    composed: Composed
  ): Promise<SocialPost> {
    post.merge({
      ...where,
      day: DateTime.fromISO(where.day),
      key: randomBytes(16).toString('hex'),
      ...composed,
      state: 'ready',
      error: null,
      containerId: null,
    })
    post.useTransaction(transactionService.getTransaction())
    await post.save()
    return post
  }

  /**
   * What the last weeks were about, the post being written left out. One that was turned
   * down told nobody anything. Posts and stories do not count for each other: a champion
   * has a story and is in the evening's post too.
   */
  private async toldBy(place: SocialPlace, day: IsoDate, slot = ''): Promise<Set<string>> {
    const since = DateTime.fromISO(day).minus({ days: REMEMBERED_DAYS }).toISODate()!
    const posts = await this.at(place)
      .whereBetween('day', [since, day])
      .whereNot('state', 'skipped')
      .whereNot((query) => query.where({ day, slot }))
    return new Set(posts.flatMap((post) => post.subjects))
  }

  private at(place: SocialPlace) {
    return SocialPost.query({ client: transactionService.getTransaction() }).where('place', place)
  }
}

/** The pictures where Instagram can fetch them. */
export const publicPicturesOf = (post: SocialPost): string[] =>
  picturesOf(post).map((path) => siteUrl(path, 'en'))

const picturesOf = (post: SocialPost): string[] =>
  post.slides.map((_, index) => `/social/${post.key}/${index + 1}.jpg`)

const summaryOf = (post: SocialPost): SocialPostSummary => ({
  id: post.id,
  day: post.day.toISODate()!,
  slot: post.slot,
  kind: post.kind,
  state: post.state,
  about: aboutOf(post.slides[0]),
  caption: post.caption,
  pictures: picturesOf(post),
  error: post.error,
  permalink: post.permalink,
  publishedAt: post.publishedAt?.toISO() ?? null,
})

function aboutOf(slide: SocialSlide): string | null {
  if (slide.kind === 'story-champion') return slide.player
  if (slide.kind === 'story-card') return slide.name
  if (slide.kind === 'story-weekend') return `${slide.month} ${slide.days}`
  if (slide.kind === 'story-fact' || slide.kind === 'story-duel') return slide.title
  return null
}

const POSTS_SHOWN = 30
const STORIES_SHOWN = 60
const REMEMBERED_DAYS = 28
const DAYS_CAUGHT_UP = 3
