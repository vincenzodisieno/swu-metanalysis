import { createHash, randomBytes } from 'node:crypto'
import { DateTime } from 'luxon'
import mail from '@adonisjs/mail/services/main'
import User from '#models/user'
import PasswordResetToken from '#models/password_reset_token'
import transactionService from '#services/transaction_service'
import localeService from '#services/locale_service'
import { siteUrl } from '#services/site_url'
import { PASSWORD_TOKEN_TTL_HOURS, type PasswordTokenType } from '#constants/auth'
import type { CardLocale } from '#constants/cards'
import AlreadyHere from '#mails/already_here'
import InviteUser from '#mails/invite_user'
import ResetPassword from '#mails/reset_password'
import VerifyEmail from '#mails/verify_email'

/**
 * A token is 32 random bytes, and only its SHA-256 is stored.
 *
 * The hash is not salted and does not need to be: the input is 256 bits of
 * entropy, so there is no dictionary to run against it, and a per-row salt
 * would cost a table scan on every verification for nothing.
 */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * `locale` is the language of whoever asked for the link, read while their request is
 * being answered: the mail leaves after the commit, when there is no request to ask.
 */
export type IssuedToken = { token: string; expiresAt: DateTime; locale: CardLocale }

export default class PasswordResetManager {
  /**
   * Issues a link and invalidates every earlier one for the same user.
   *
   * Without that a revoked invitation stays usable: an address typed wrong,
   * corrected, and re-sent would leave the first link live in whichever
   * stranger's inbox it landed in.
   */
  async issue(user: User, type: PasswordTokenType): Promise<IssuedToken> {
    const trx = transactionService.getTransaction()
    const token = randomBytes(32).toString('base64url')
    const expiresAt = DateTime.now().plus({ hours: PASSWORD_TOKEN_TTL_HOURS[type] })

    await PasswordResetToken.query({ client: trx })
      .where('userId', user.id)
      .whereNull('usedAt')
      .update({ usedAt: DateTime.now() })

    await PasswordResetToken.create(
      { userId: user.id, tokenHash: hashToken(token), type, expiresAt, usedAt: null },
      { client: trx }
    )

    return { token, expiresAt, locale: localeService.get() }
  }

  /**
   * Whether this account was sent a link a moment ago.
   *
   * The self-service form is otherwise a mail bomb aimed at any address the
   * sender likes: it needs no account and no proof, and every submission puts
   * another message in someone else's inbox.
   */
  async issuedRecently(user: User, withinSeconds = 60): Promise<boolean> {
    const trx = transactionService.getTransaction()
    const since = DateTime.now().minus({ seconds: withinSeconds })
    const recent = await PasswordResetToken.query({ client: trx })
      .where('userId', user.id)
      .where('createdAt', '>', since.toSQL()!)
      .first()

    return recent !== null
  }

  /**
   * The user a live link belongs to, or null for one that is spent, expired, invented, or was
   * sent to do something else.
   */
  async verify(
    token: string,
    sentTo: readonly PasswordTokenType[]
  ): Promise<{ record: PasswordResetToken; user: User } | null> {
    const trx = transactionService.getTransaction()
    const record = await PasswordResetToken.query({ client: trx })
      .where('tokenHash', hashToken(token))
      .whereIn('type', [...sentTo])
      .whereNull('usedAt')
      .where('expiresAt', '>', DateTime.now().toSQL()!)
      .preload('user')
      .first()

    return record?.user ? { record, user: record.user } : null
  }

  /**
   * Spends the link and sets the password.
   *
   * Every access token the account holds is dropped with it: a password is
   * reset because the old one may be in someone else's hands, and a session
   * opened with it would outlive the password it was opened under.
   *
   * Not with a confirmation link: that one goes out to an address nobody has proven yet.
   */
  async consume(token: string, password: string): Promise<User | null> {
    const found = await this.verify(token, SETS_A_PASSWORD)
    if (!found) return null

    const trx = transactionService.getTransaction()
    const { record, user } = found

    record.usedAt = DateTime.now()
    await record.useTransaction(trx).save()

    user.password = password
    // Opening the link is the same proof the confirmation mail asks for, so an
    // account that reached its password through the inbox is not then told to
    // go and confirm the inbox.
    user.emailVerifiedAt = user.emailVerifiedAt ?? DateTime.now()
    await user.useTransaction(trx).save()

    await User.accessTokens
      .all(user)
      .then((tokens) =>
        Promise.all(tokens.map((existing) => User.accessTokens.delete(user, existing.identifier)))
      )

    return user
  }

  /**
   * Spends a confirmation link and marks the address proven.
   *
   * Separate from `consume` because nothing is being set here: the password was
   * chosen at signup, and a link that also accepted one would be a way to
   * change the password of any account whose confirmation mail was intercepted.
   */
  async confirmEmail(token: string): Promise<User | null> {
    const found = await this.verify(token, ['verify'])
    if (!found) return null

    const trx = transactionService.getTransaction()
    const { record, user } = found

    record.usedAt = DateTime.now()
    await record.useTransaction(trx).save()

    user.emailVerifiedAt = DateTime.now()
    await user.useTransaction(trx).save()

    return user
  }

  async sendInvite(user: User, issued: IssuedToken, invitedBy: string | null) {
    await mail.send(new InviteUser(user, this.link('invite', issued), issued, invitedBy))
  }

  async sendReset(user: User, issued: IssuedToken) {
    await mail.send(new ResetPassword(user, this.link('reset-password', issued), issued))
  }

  async sendAlreadyHere(user: User, issued: IssuedToken) {
    await mail.send(new AlreadyHere(user, this.link('reset-password', issued), issued))
  }

  async sendVerification(user: User, issued: IssuedToken) {
    await mail.send(new VerifyEmail(user, this.link('verify-email', issued), issued))
  }

  /**
   * The link lands on the site, not on the API: what the recipient needs is a
   * form, and the endpoint that accepts the new password has nothing to render.
   */
  private link(path: string, { token, locale }: IssuedToken): string {
    return siteUrl(`/${path}/${encodeURIComponent(token)}`, locale)
  }
}

export const SETS_A_PASSWORD: readonly PasswordTokenType[] = ['reset', 'invite']
