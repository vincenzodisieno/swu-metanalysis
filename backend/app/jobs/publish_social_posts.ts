import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import type SocialPost from '#models/social_post'
import SocialManager from '#managers/social_manager'
import SocialAccounts from '#managers/social/accounts'
import { dayAsked, inTransaction, putOut } from '#managers/social/publisher'
import { FEED_SLOTS, type FeedSlot } from '#constants/social'

type PublishSocialPostsPayload = {
  /** The day the posts are about. Defaults to today. */
  day?: string
  /** "midday" or "evening". Both without it. */
  slot?: string
  /** "no" writes the posts and leaves them to be read. */
  publish?: string
  /** One post already written, or one story, by its id; the rest is then ignored. */
  post?: number | string
}

/** The day's posts on Instagram: written if nobody has yet, then put out. */
export default class PublishSocialPosts extends BaseJob<PublishSocialPostsPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  async perform() {
    const posts = await this.postsAsked()
    if (posts.length === 0) return { published: 0, reason: 'nothing to say' }

    const told = { posts: posts.map((post) => `${post.kind}, ${post.slides.length} pictures`) }
    if (this.payload.publish?.trim().toLowerCase() === 'no') {
      return { ...told, published: 0, reason: 'written, to be read first' }
    }
    const waiting = posts.filter((post) => post.state === 'ready' || post.state === 'failed')
    if (waiting.length === 0) return { ...told, published: 0, reason: 'already out, or skipped' }

    const account = await inTransaction(() => new SocialAccounts().publishing())
    if (!account) return { ...told, published: 0, reason: 'no Instagram account connected' }

    this.report({ status: 'running', progress: 20, message: 'publishing on Instagram' })
    const links: (string | null)[] = []
    for (const post of waiting) links.push(await putOut(account, post))
    return { ...told, published: links.length, links }
  }

  private async postsAsked(): Promise<SocialPost[]> {
    const manager = new SocialManager()
    const { post: id } = this.payload
    if (id) return [await inTransaction(() => manager.find(id))]

    const day = dayAsked(this.payload.day)
    const posts: SocialPost[] = []
    for (const slot of this.slotsAsked()) {
      const post = await inTransaction(() => manager.preparePost(day, slot))
      if (post) posts.push(post)
    }
    return posts
  }

  private slotsAsked(): readonly FeedSlot[] {
    const asked = FEED_SLOTS.find((slot) => slot === this.payload.slot?.trim())
    return asked ? [asked] : FEED_SLOTS
  }
}
