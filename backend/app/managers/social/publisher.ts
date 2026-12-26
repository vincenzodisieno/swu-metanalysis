import db from '@adonisjs/lucid/services/db'
import type SocialPost from '#models/social_post'
import SocialManager, { publicPicturesOf } from '#managers/social_manager'
import {
  containerState,
  prepareCarousel,
  prepareStory,
  publishContainer,
  type InstagramAccount,
} from '#services/instagram_service'
import transactionService from '#services/transaction_service'
import { isIsoDate, type IsoDate } from '#constants/weeks'

/**
 * Puts one post or one story out, once. What happened is written down either way, and a
 * failure is thrown again for the job that asked.
 */
export async function putOut(account: InstagramAccount, post: SocialPost): Promise<string | null> {
  const manager = new SocialManager()
  try {
    const permalink = await publish(account, post, manager)
    await inTransaction(() => manager.markPublished(post.id, permalink))
    return permalink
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
  return asked && isIsoDate(asked) ? asked : new Date().toISOString().slice(0, 10)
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
