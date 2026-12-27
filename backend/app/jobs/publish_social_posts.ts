import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import type SocialPost from '#models/social_post'
import SocialManager from '#managers/social_manager'
import { tellDiscord } from '#managers/social/discord'
import {
  dayAsked,
  inTransaction,
  isWaiting,
  outcomeOf,
  putOnInstagram,
} from '#managers/social/publisher'
import { FEED_SLOTS, type FeedSlot } from '#constants/social'

type PublishSocialPostsPayload = {
  /** The day the posts are about. Defaults to today. */
  day?: string
  /** "midday", "afternoon", "evening", or two of them with a comma. All three without it. */
  slot?: string
  /** "no" writes the posts and leaves them to be read. */
  publish?: string
  /** Posts and stories already written, by their ids; the rest is then ignored. */
  posts?: number[]
}

/** The day's posts: written if nobody has yet, then put out on Discord and on Instagram. */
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

    const discord = await tellDiscord(posts)
    const instagram = await putOnInstagram(posts.filter(isWaiting), (step) => this.report(step))
    return { ...told, ...outcomeOf(discord, instagram) }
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
    const names = (this.payload.slot ?? '').split(',').map((name) => name.trim())
    const asked = FEED_SLOTS.filter((slot) => names.includes(slot))
    return asked.length > 0 ? asked : FEED_SLOTS
  }
}
