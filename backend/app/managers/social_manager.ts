import { randomBytes } from 'node:crypto'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import SocialPost from '#models/social_post'
import SocialAccounts from '#managers/social/accounts'
import { altTextOf } from '#managers/social/alt_text'
import SocialChannels from '#managers/social/channels'
import SocialComposer from '#managers/social/composer'
import { DAYS_A_KIND_LASTS, coversAround, type Around } from '#managers/social/covers'
import { daysAfter, isWeekend, type Composed } from '#managers/social/words'
import type { InstagramPicture } from '#services/instagram_service'
import { siteUrl } from '#services/site_url'
import transactionService from '#services/transaction_service'
import { answerSocialPostValidator, composeSocialPostValidator } from '#validators/social'
import {
  CURIOSITY_HOURS,
  CURIOSITY_SLOTS,
  FEED_SLOTS,
  STORIES_A_DAY,
  WEEKEND_CURIOSITIES,
  type CuriositySlot,
  type FeedSlot,
  type SocialKind,
  type SocialPlace,
  type SocialSlide,
  type SocialState,
  type StoryKind,
} from '#constants/social'
import { isIsoDate, today, type IsoDate } from '#constants/weeks'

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
  /** When it went out on Discord, whatever happened to it on Instagram. */
  discordAt: string | null
}

export type SocialPage = {
  /** Null until somebody connects one: posts are written all the same, to be put out by hand. */
  account: { username: string; expiresAt: string } | null
  /** The Discord channel they go out to as well, or null. */
  channel: { name: string } | null
  /** From the latest. */
  days: SocialDay[]
}

/** Everything that belongs to one day, in the order it goes out. */
export type SocialDay = {
  day: IsoDate
  posts: SocialPostSummary[]
  stories: SocialPostSummary[]
}

/** Writes down what goes on the Instagram page, and remembers what went out. */
export default class SocialManager {
  private composer = new SocialComposer()

  async page(): Promise<SocialPage> {
    const posts = await SocialPost.query({ client: transactionService.getTransaction() })
      .whereIn('day', (query) =>
        query.from('social_posts').distinct('day').orderBy('day', 'desc').limit(DAYS_SHOWN)
      )
      .orderBy('day', 'desc')
      .orderBy('id')
    return {
      account: await new SocialAccounts().current(),
      channel: await new SocialChannels().current(),
      days: byDay(posts),
    }
  }

  /**
   * Everything a day has to say that nobody has written yet, posts and stories. With an hour,
   * that post alone and from the beginning, with the figures of now.
   */
  async write(payload: unknown): Promise<void> {
    const { day, slot } = await composeSocialPostValidator.validate(payload)
    if (!isIsoDate(day)) {
      throw new Exception(`${day} is not a day`, { status: 422, code: 'E_NOT_A_DAY' })
    }
    if (slot) return this.rewriteAt(day, slot)

    for (const hour of FEED_SLOTS) await this.preparePost(day, hour)
    await this.prepareChampions(day)
    for (const hour of isWeekend(day) ? WEEKEND_CURIOSITIES : CURIOSITY_SLOTS) {
      await this.prepareCuriosity(day, hour)
    }
  }

  /** What a day still has to put out: its posts, then its stories. */
  async waitingOn(day: IsoDate): Promise<number[]> {
    const waiting = await SocialPost.query({ client: transactionService.getTransaction() })
      .where('day', day)
      .whereIn('state', ['ready', 'failed'])
      .orderByRaw(`place = 'story', case when place = 'feed' then ${HOUR_OF_A_POST} else 0 end`)
      .orderBy('id')
    return waiting.map((post) => post.id)
  }

  /** The post of an hour, written the first time it is asked for. Null with nothing to say. */
  async preparePost(day: IsoDate, slot: FeedSlot): Promise<SocialPost | null> {
    const written = await this.at('feed').where({ day, slot }).first()
    if (written) return written

    const composed = await this.compose(day, slot)
    return composed && this.save(new SocialPost(), { day, place: 'feed', slot }, composed)
  }

  /** Under a new address: Instagram keeps the old one. */
  private async rewriteAt(day: IsoDate, slot: FeedSlot): Promise<void> {
    const written = await this.at('feed').where({ day, slot }).first()
    if (written?.state === 'published') return

    const composed = await this.compose(day, slot)
    if (composed) {
      await this.save(written ?? new SocialPost(), { day, place: 'feed', slot }, composed)
    }
  }

  private async compose(day: IsoDate, slot: FeedSlot): Promise<Composed | null> {
    const told = await this.toldBy('feed', day, slot)
    return this.composer.post(day, slot, told, await this.around(day, slot))
  }

  /**
   * A story for every champion who has none yet, and one that opens their weekend. The days
   * before are asked again unless told otherwise, because melee fills in late.
   */
  async prepareChampions(
    day: IsoDate,
    since: IsoDate = daysAfter(day, -DAYS_CAUGHT_UP)
  ): Promise<SocialPost[]> {
    const composed = await this.composer.championStories(since, day, await this.championsTold(day))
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
      .limit(CURIOSITIES_REMEMBERED)
    const composed = await this.composer.curiosity(
      day,
      await this.toldBy('story', day),
      await this.around(day),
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

  /** The same for Discord, which has no limit a day and does not care what is on Instagram. */
  storiesForDiscord(day: IsoDate): Promise<SocialPost[]> {
    return this.at('story')
      .whereNull('discordAt')
      .whereBetween('day', [daysAfter(day, -1), day])
      .whereNot((query) => query.where('day', today()).whereIn('slot', curiositiesToCome()))
      .orderBy('id')
  }

  championsOf(from: IsoDate, to: IsoDate): Promise<SocialPost[]> {
    return this.at('story').where('kind', 'champion').whereBetween('day', [from, to]).orderBy('id')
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
      .whereNot((query) => query.where('day', today()).whereIn('slot', curiositiesToCome()))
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

  async markOnDiscord(ids: number[]): Promise<void> {
    await SocialPost.query({ client: transactionService.getTransaction() })
      .whereIn('id', ids)
      .update({ discordAt: DateTime.now().toSQL() })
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
   * The champions who have their story, on whatever day: a day that is over can be written
   * after the ones that follow it. One that was turned down is not written again either.
   */
  private async championsTold(day: IsoDate): Promise<Set<string>> {
    const since = DateTime.fromISO(day).minus({ days: REMEMBERED_DAYS }).toISODate()!
    const stories = await this.at('story')
      .where('day', '>=', since)
      .whereIn('kind', ['weekend', 'champion'])
    return new Set(stories.flatMap((story) => story.subjects))
  }

  /**
   * What the weeks before and after are about, the post being written left out: a day can be
   * written after the ones that follow it, and it said the same as they did. One that was
   * turned down told nobody anything. Posts and stories do not count for each other: a
   * champion has a story and is in the evening's post too.
   */
  private async toldBy(place: SocialPlace, day: IsoDate, slot = ''): Promise<Set<string>> {
    const posts = await this.at(place)
      .whereBetween('day', daysEachSide(day, REMEMBERED_DAYS))
      .whereNot('state', 'skipped')
      .whereNot((query) => query.where({ day, slot }))
    return new Set(posts.flatMap((post) => post.subjects))
  }

  /** What is on the page next to it: posts and stories together, because people see both. */
  private async around(day: IsoDate, slot = ''): Promise<Around> {
    const posts = await SocialPost.query({ client: transactionService.getTransaction() })
      .whereBetween('day', daysEachSide(day, DAYS_A_KIND_LASTS))
      .whereNot('state', 'skipped')
      .whereNot((query) => query.where({ place: 'feed', day, slot }))
    const written = posts.map(({ place, kind, slides, slot: hour, day: date }) => ({
      place,
      kind,
      slides,
      slot: hour,
      day: date.toISODate()!,
    }))
    return coversAround(written, day, slot)
  }

  private at(place: SocialPlace) {
    return SocialPost.query({ client: transactionService.getTransaction() }).where('place', place)
  }
}

/** The pictures where Instagram can fetch them. */
export const publicPicturesOf = (post: SocialPost): InstagramPicture[] =>
  picturesOf(post).map((path, index) => ({
    address: siteUrl(path, 'en'),
    alt: altTextOf(post.slides[index]),
  }))

const picturesOf = (post: SocialPost): string[] =>
  post.slides.map((_, index) => `/social/${post.key}/${index + 1}.jpg`)

function byDay(posts: SocialPost[]): SocialDay[] {
  const days = new Map<IsoDate, SocialDay>()
  for (const post of posts) {
    const summary = summaryOf(post)
    const known = days.get(summary.day) ?? { day: summary.day, posts: [], stories: [] }
    if (post.place === 'feed') known.posts.push(summary)
    else known.stories.push(summary)
    days.set(summary.day, known)
  }

  const hourOf = (post: SocialPostSummary) => FEED_SLOTS.findIndex((slot) => slot === post.slot)
  for (const { posts: ofDay } of days.values()) ofDay.sort((a, b) => hourOf(a) - hourOf(b))
  return [...days.values()]
}

/** Today's curiosities may be written in the morning, to be read; each goes out at its hour. */
function curiositiesToCome(): CuriositySlot[] {
  const { hour } = DateTime.now().setZone('Europe/Rome')
  return CURIOSITY_SLOTS.filter((slot) => CURIOSITY_HOURS[slot] > hour)
}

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
  discordAt: post.discordAt?.toISO() ?? null,
})

function aboutOf(slide: SocialSlide): string | null {
  if (slide.kind === 'story-champion') return slide.player
  if (slide.kind === 'story-card') return slide.name
  if (slide.kind === 'story-weekend') return `${slide.month} ${slide.days}`
  if (slide.kind === 'story-fact' || slide.kind === 'story-duel') return slide.title
  if (slide.kind === 'story-number') return slide.title
  return null
}

/** Stories have an afternoon too, and go out in the order they were written. */
const HOUR_OF_A_POST = `array_position(array['${FEED_SLOTS.join("', '")}'], slot::text)`

const daysEachSide = (day: IsoDate, days: number): [IsoDate, IsoDate] => [
  daysAfter(day, -days),
  daysAfter(day, days),
]

const DAYS_SHOWN = 21
const CURIOSITIES_REMEMBERED = 60
const REMEMBERED_DAYS = 28
const DAYS_CAUGHT_UP = 3
