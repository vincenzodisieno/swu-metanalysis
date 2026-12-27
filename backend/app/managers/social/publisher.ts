import db from '@adonisjs/lucid/services/db'
import type SocialPost from '#models/social_post'
import SocialManager, { publicPicturesOf } from '#managers/social_manager'
import SocialAccounts from '#managers/social/accounts'
import type { DiscordRun } from '#managers/social/discord'
import {
  containerState,
  prepareCarousel,
  prepareStory,
  publishContainer,
  type InstagramAccount,
} from '#services/instagram_service'
import transactionService from '#services/transaction_service'
import { isIsoDate, today, type IsoDate } from '#constants/weeks'

export type InstagramRun = { published: number; refused: string[]; reason?: string }

/** One after the other, on the account that is connected. Does nothing without one. */
export async function putOnInstagram(
  posts: SocialPost[],
  onNext: (step: { status: 'running'; progress: number; message: string }) => void
): Promise<InstagramRun> {
  if (posts.length === 0) return { published: 0, refused: [], reason: 'nothing left to publish' }

  const account = await inTransaction(() => new SocialAccounts().publishing())
  if (!account) return { published: 0, refused: [], reason: 'no Instagram account connected' }

  const refused: string[] = []
  for (const [done, post] of posts.entries()) {
    onNext({
      status: 'running',
      progress: Math.round((done / posts.length) * 100),
      message: `${done + 1} of ${posts.length}`,
    })
    try {
      await putOut(account, post)
    } catch (error) {
      refused.push(error instanceof Error ? error.message : String(error))
    }
  }
  return { published: posts.length - refused.length, refused }
}

/**
 * What a job says it did. A place that refused something does not cost the other its posts,
 * so this comes after both: it fails the run, which is tried again for what is left.
 */
export function outcomeOf(discord: DiscordRun, instagram: InstagramRun) {
  const refused = [...discord.refused, ...instagram.refused]
  if (refused.length > 0) throw new Error(refused.join('; '))
  const { published, reason } = instagram
  return { discord: discord.told, published, ...(reason ? { reason } : {}) }
}

/** What already went out on Instagram, or was turned down, is not put out again. */
export const isWaiting = ({ state }: SocialPost) => state === 'ready' || state === 'failed'

/**
 * Puts one post or one story out, once. What happened is written down either way, and a
 * failure is thrown again for the job that asked.
 */
async function putOut(account: InstagramAccount, post: SocialPost): Promise<void> {
  const manager = new SocialManager()
  try {
    const permalink = await publish(account, post, manager)
    await inTransaction(() => manager.markPublished(post.id, permalink))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    await inTransaction(() => manager.markFailed(post.id, reason))
    throw error
  }
}

async function publish(
  account: InstagramAccount,
  post: SocialPost,
  manager: SocialManager
): Promise<string | null> {
  if (post.containerId && (await wentOut(account, post.containerId))) return null

  const pictures = publicPicturesOf(post)
  const container =
    post.place === 'story'
      ? await prepareStory(account, pictures[0])
      : await prepareCarousel(account, pictures, post.caption)
  await inTransaction(() => manager.rememberContainer(post.id, container))
  return publishContainer(account, container)
}

/** A run can fail after Instagram took the post and before it said so. */
const wentOut = async (account: InstagramAccount, container: string) =>
  (await containerState(account, container)) === 'PUBLISHED'

/** The day a job was asked about, today when nobody said. */
export function dayAsked(day: string | undefined): IsoDate {
  const asked = day?.trim()
  return asked && isIsoDate(asked) ? asked : today()
}

/** A job runs outside a request, so nothing has opened one; see transaction_service. */
export async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
  const trx = await db.transaction()
  try {
    const result = await transactionService.runWithTrx(trx, work)
    await trx.commit()
    return result
  } catch (error) {
    await trx.rollback()
    throw error
  }
}
