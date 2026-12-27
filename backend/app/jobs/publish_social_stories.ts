import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import SocialManager from '#managers/social_manager'
import { tellDiscord } from '#managers/social/discord'
import { dayAsked, inTransaction, outcomeOf, putOnInstagram } from '#managers/social/publisher'
import { CURIOSITY_SLOTS } from '#constants/social'
import type { IsoDate } from '#constants/weeks'

type PublishSocialStoriesPayload = {
  /** Defaults to today. */
  day?: string
  /** One of `CURIOSITY_SLOTS` for a curiosity. Without it, the new champions. */
  slot?: string
}

/** Stories, on Discord and on Instagram: who won an event, or one thing worth knowing. */
export default class PublishSocialStories extends BaseJob<PublishSocialStoriesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  #manager = new SocialManager()

  async perform() {
    const day = dayAsked(this.payload.day)
    const written = await inTransaction(() => this.write(day))

    const discord = await tellDiscord(
      await inTransaction(() => this.#manager.storiesForDiscord(day))
    )
    const waiting = await inTransaction(() => this.#manager.storiesToPublish(day))
    const instagram = await putOnInstagram(waiting, (step) => this.report(step))
    return { day, written, ...outcomeOf(discord, instagram) }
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
}
