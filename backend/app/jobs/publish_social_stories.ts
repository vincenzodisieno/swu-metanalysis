import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import type SocialPost from '#models/social_post'
import SocialManager from '#managers/social_manager'
import SocialAccounts from '#managers/social/accounts'
import { dayAsked, inTransaction, putOut } from '#managers/social/publisher'
import { CURIOSITY_SLOTS } from '#constants/social'
import type { InstagramAccount } from '#services/instagram_service'
import type { IsoDate } from '#constants/weeks'

type PublishSocialStoriesPayload = {
  /** Defaults to today. */
  day?: string
  /** "morning", "afternoon" or "night" for a curiosity. Without it, the new champions. */
  slot?: string
}

/** Stories on Instagram: one for everybody who won an event, or one thing worth knowing. */
export default class PublishSocialStories extends BaseJob<PublishSocialStoriesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  #manager = new SocialManager()

  async perform() {
    const day = dayAsked(this.payload.day)
    const written = await inTransaction(() => this.write(day))
    const account = await inTransaction(() => new SocialAccounts().publishing())
    if (!account) return { day, written, published: 0, reason: 'no Instagram account connected' }

    const waiting = await inTransaction(() => this.#manager.storiesToPublish(day))
    const refused = await this.publishAll(account, waiting)
    // The others went out all the same; the run is tried again for the ones left.
    if (refused.length > 0) throw new Error(refused.join('; '))
    return { day, written, published: waiting.length }
  }

  private async write(day: IsoDate): Promise<number> {
    const slot = CURIOSITY_SLOTS.find((name) => name === this.payload.slot?.trim())
    if (slot) {
      const curiosity = await this.#manager.prepareCuriosity(day, slot)
      return curiosity ? 1 : 0
    }
    const champions = await this.#manager.prepareChampions(day)
    return champions.length
  }

  /** Returns what Instagram said of those it did not take. */
  private async publishAll(account: InstagramAccount, stories: SocialPost[]): Promise<string[]> {
    const refused: string[] = []
    for (const [index, story] of stories.entries()) {
      this.report({
        status: 'running',
        progress: Math.round((index / stories.length) * 100),
        message: `story ${index + 1} of ${stories.length}`,
      })
      try {
        await putOut(account, story)
      } catch (error) {
        refused.push(error instanceof Error ? error.message : String(error))
      }
    }
    return refused
  }
}
