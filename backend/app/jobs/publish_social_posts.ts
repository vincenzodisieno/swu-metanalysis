import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import type SocialPost from '#models/social_post'
import SocialManager from '#managers/social_manager'
import SocialAccounts from '#managers/social/accounts'
import { dayAsked, inTransaction, putOutAll } from '#managers/social/publisher'
import { FEED_SLOTS, type FeedSlot } from '#constants/social'

type PublishSocialPostsPayload = {
  /** The day the posts are about. Defaults to today. */
  day?: string
  /** "midday" or "evening". Both without it. */
  slot?: string
  /** "no" writes the posts and leaves them to be read. */
  publish?: string
  /** Posts and stories already written, by their ids; the rest is then ignored. */
  posts?: number[]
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

    const refused = await putOutAll(account, waiting, (done) =>
      this.report({
        status: 'running',
        progress: Math.round((done / waiting.length) * 100),
        message: `${done + 1} of ${waiting.length}`,
      })
    )
    // The others went out all the same; the run is tried again for the ones left.
    if (refused.length > 0) throw new Error(refused.join('; '))
    return { ...told, published: waiting.length }
  }

  private async postsAsked(): Promise<SocialPost[]> {
    const manager = new SocialManager()
    const posts: SocialPost[] = []
    if (this.payload.posts) {
      for (const id of this.payload.posts) {
        posts.push(await inTransaction(() => manager.find(id)))
      }
      return posts
    }

    const day = dayAsked(this.payload.day)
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
