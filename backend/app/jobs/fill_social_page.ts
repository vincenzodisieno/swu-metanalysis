import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import type SocialPost from '#models/social_post'
import SocialManager from '#managers/social_manager'
import SocialAccounts from '#managers/social/accounts'
import { inTransaction, putOutAll } from '#managers/social/publisher'
import { daysAfter } from '#managers/social/words'
import { FEED_SLOTS } from '#constants/social'
import { isIsoDate, today, type IsoDate } from '#constants/weeks'

type FillSocialPagePayload = {
  dateFrom?: string
  /** Defaults to the first day, so one day can be asked for on its own. */
  dateTo?: string
}

/**
 * Days that are over, put out in one go from the oldest: what a page that has just been
 * opened starts from. The curiosities are left out, because they last a day; the champions
 * are there to be kept in the highlights.
 */
export default class FillSocialPage extends BaseJob<FillSocialPagePayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  #manager = new SocialManager()

  async perform() {
    const days = daysAsked(this.payload)
    const posts = await this.postsOf(days)
    const stories = await this.championsOf(days)
    const written = { posts: posts.length, stories: stories.length }

    const account = await inTransaction(() => new SocialAccounts().publishing())
    if (!account) return { ...written, published: 0, reason: 'no Instagram account connected' }

    const waiting = [...posts, ...stories]
    const refused = await putOutAll(account, waiting, (done) =>
      this.report({
        status: 'running',
        progress: Math.round((done / waiting.length) * 100),
        message: `${done + 1} of ${waiting.length}`,
      })
    )
    if (refused.length > 0) throw new Error(refused.join('; '))
    return { ...written, published: waiting.length }
  }

  /** What already went out, or was turned down, stays as it is. */
  private async postsOf(days: IsoDate[]): Promise<SocialPost[]> {
    const posts: SocialPost[] = []
    for (const day of days) {
      for (const slot of FEED_SLOTS) {
        const post = await inTransaction(() => this.#manager.preparePost(day, slot))
        if (post?.state === 'ready' || post?.state === 'failed') posts.push(post)
      }
    }
    return posts
  }

  private async championsOf(days: IsoDate[]): Promise<SocialPost[]> {
    const [first] = days
    const last = days.at(-1)!
    await inTransaction(() => this.#manager.prepareChampions(last, first))
    return inTransaction(() => this.#manager.championsToPublish(first, last))
  }
}

function daysAsked({ dateFrom, dateTo }: FillSocialPagePayload): IsoDate[] {
  const from = dateFrom?.trim()
  const to = dateTo?.trim() || from
  if (!isIsoDate(from) || !isIsoDate(to)) throw new Error('Say which days to put out')
  if (to >= today()) throw new Error('Only days that are over: today has its own schedule')

  const days: IsoDate[] = []
  for (let day = from; day <= to; day = daysAfter(day, 1)) days.push(day)
  if (days.length === 0 || days.length > MOST_DAYS) {
    throw new Error(`Between one and ${MOST_DAYS} days at a time: Instagram takes fifty a day`)
  }
  return days
}

const MOST_DAYS = 7
