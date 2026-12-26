import encryption from '@adonisjs/core/services/encryption'
import logger from '@adonisjs/core/services/logger'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import SocialAccount from '#models/social_account'
import { renewToken, whoIs, type InstagramAccount } from '#services/instagram_service'
import transactionService from '#services/transaction_service'
import { connectSocialAccountValidator } from '#validators/social'

/** The Instagram account the page publishes to. Its token never leaves the backend. */
export default class SocialAccounts {
  async current(): Promise<{ username: string; expiresAt: string } | null> {
    const account = await this.find()
    return account && { username: account.username, expiresAt: account.expiresAt.toISO()! }
  }

  /** Asked of Instagram before it is kept, so a token cut short is refused right away. */
  async connect(payload: unknown): Promise<void> {
    const { token } = await connectSocialAccountValidator.validate(payload)
    const profile = await whoIs(token).catch((error: Error) => {
      throw new Exception(error.message, { status: 422, code: 'E_INSTAGRAM_REFUSED' })
    })
    await this.disconnect()
    await SocialAccount.create(
      {
        instagramId: profile.id,
        username: profile.username,
        token: encryption.encrypt(token),
        expiresAt: DateTime.now().plus({ days: TOKEN_LIFE_DAYS }),
        refreshedAt: DateTime.now(),
      },
      { client: transactionService.getTransaction() }
    )
  }

  async disconnect(): Promise<void> {
    await SocialAccount.query({ client: transactionService.getTransaction() }).delete()
  }

  /**
   * The account to publish with, its token renewed once a week: it would die after sixty
   * days, and a page that posts by itself is one nobody looks after.
   */
  async publishing(): Promise<InstagramAccount | null> {
    const account = await this.find()
    if (!account) return null

    const token = encryption.decrypt<string>(account.token)
    if (!token) throw new Error('The Instagram token cannot be read any more: connect it again')
    if (account.refreshedAt > DateTime.now().minus({ days: RENEW_EVERY_DAYS })) {
      return { id: account.instagramId, token }
    }
    return { id: account.instagramId, token: await this.renewed(account, token) }
  }

  private async renewed(account: SocialAccount, token: string): Promise<string> {
    try {
      const next = await renewToken(token)
      account.merge({
        token: encryption.encrypt(next.token),
        expiresAt: DateTime.now().plus({ seconds: next.seconds }),
        refreshedAt: DateTime.now(),
      })
      await account.save()
      return next.token
    } catch (error) {
      // The one in hand is good until its day comes, and tomorrow this is tried again.
      logger.warn({ err: error }, 'the Instagram token could not be renewed')
      return token
    }
  }

  private find(): Promise<SocialAccount | null> {
    return SocialAccount.query({ client: transactionService.getTransaction() }).first()
  }
}

const TOKEN_LIFE_DAYS = 60
const RENEW_EVERY_DAYS = 7
