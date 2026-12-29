import User from '#models/user'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import type { ModifierMap } from '#managers/modifiers'
import {
  decodeListQuery,
  STICKY_SCOPE_FIELDS,
  type ListFilter,
  type ListSort,
} from '#constants/list_query'
import transactionService from '#services/transaction_service'
import {
  createUserValidator,
  updateUserValidator,
  signupValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} from '#validators/user'
import PasswordResetManager from '#managers/password_reset_manager'
import hash from '@adonisjs/core/services/hash'
import logger from '@adonisjs/core/services/logger'
import { errors } from '@adonisjs/auth'
import EmailNotVerifiedException from '#exceptions/email_not_verified_exception'
import SignIn from '#models/sign_in'
import { GUEST_EMAIL, type SignInKind } from '#constants/sign_ins'

export default class UserManager extends BaseManager<
  typeof User,
  typeof createUserValidator,
  typeof updateUserValidator
> {
  protected model = User
  protected filters = [search<typeof User>(['fullName', 'email'])]
  protected createValidator = createUserValidator
  protected updateValidator = updateUserValidator
  protected relations = { role: 'role' }

  protected modifiers: ModifierMap = {
    fullName: { column: 'full_name', operators: ['contains'], sortable: true },
    email: { column: 'email', operators: ['contains'], sortable: true },
    roleId: { column: 'role_id', operators: ['eq', 'in'] },
    createdAt: { column: 'created_at', operators: ['gte', 'lte', 'between'], sortable: true },
  }

  protected defaultSort: ListSort[] = [{ field: 'email', direction: 'asc' }]

  /**
   * A user created without a password is invited rather than rejected: the
   * account exists with no way in until the link is opened.
   *
   * The mail goes out after the request's transaction commits, never inside
   * it. Sent inside, a later failure would roll the user back and leave a live
   * invitation to an account that does not exist.
   */
  async create(payload: unknown, invitedBy: string | null = null) {
    const withRole =
      payload && typeof payload === 'object' && !('roleId' in payload)
        ? { ...payload, roleId: null }
        : payload

    const user = await super.create(withRole)
    // Not `=== null`: the column is nullable, but a payload that simply omitted
    // the key leaves the attribute undefined on the fresh instance.
    if (!user.password) await this.invite(user, invitedBy)

    return user
  }

  /** Also the recovery path when the first invitation never arrived. */
  async invite(user: User, invitedBy: string | null = null) {
    const resets = new PasswordResetManager()
    const issued = await resets.issue(user, 'invite')

    transactionService.getTransaction().after('commit', () => {
      resets.sendInvite(user, issued, invitedBy).catch((error) => {
        logger.error({ err: error, userId: user.id }, 'failed to send the invitation mail')
      })
    })
  }

  /**
   * Always reports success, whether or not the address is on file.
   *
   * A form that says "no such user" is a membership oracle: anyone can feed it
   * a list of addresses and learn which ones hold accounts here.
   */
  async forgotPassword(payload: unknown) {
    const { email: address } = await forgotPasswordValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const user = await User.query({ client: trx }).where('email', address).first()
    if (!user) return

    const resets = new PasswordResetManager()
    if (await resets.issuedRecently(user)) return

    const type = user.password ? 'reset' : 'invite'
    const issued = await resets.issue(user, type)

    trx.after('commit', () => {
      const send =
        type === 'invite' ? resets.sendInvite(user, issued, null) : resets.sendReset(user, issued)
      send.catch((error) => {
        logger.error({ err: error, userId: user.id }, 'failed to send the password reset mail')
      })
    })
  }

  async resetPassword(payload: unknown) {
    const { token, password } = await resetPasswordValidator.validate(payload)
    return new PasswordResetManager().consume(token, password)
  }

  /**
   * Creates the account and opens no session.
   *
   * The form is public, so the address on it is a claim and nothing more:
   * anyone can type someone else's. Handing back a token here would make the
   * registration form a way to hold an account under an address you cannot
   * read, which is what the confirmation link is there to prevent.
   *
   * An address that is already here is told so by mail and never by the form, for
   * forgotPassword's reason.
   */
  async signup(payload: unknown): Promise<void> {
    const { fullName, email, password } = await signupValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const existing = await User.query({ client: trx }).where('email', email).first()
    if (existing) {
      // What creating an account spends its time on: a quicker answer would tell them apart.
      await hash.make(password)
      await this.sendWayBackIn(existing)
      return
    }

    const user = await User.create({ fullName, email, password }, { client: trx })
    await this.sendVerification(user)
  }

  /**
   * To whoever signs up with an address that has an account, confirmed or not.
   *
   * The link asks for a new password instead of confirming the one just typed, or the one an
   * unconfirmed account was left with: either may have been chosen by somebody else, who
   * would then hold the account of the person opening the mail.
   */
  private async sendWayBackIn(user: User) {
    const resets = new PasswordResetManager()
    if (await resets.issuedRecently(user)) return
    if (!user.password) return this.invite(user)

    const issued = await resets.issue(user, 'reset')
    transactionService.getTransaction().after('commit', () => {
      resets.sendAlreadyHere(user, issued).catch((error) => {
        logger.error({ err: error, userId: user.id }, 'failed to send the already-here mail')
      })
    })
  }

  /**
   * Answers the same way whether or not the address is on file, and whether or
   * not it is already confirmed - the reasoning is forgotPassword's.
   */
  async resendVerification(payload: unknown) {
    const { email: address } = await forgotPasswordValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const user = await User.query({ client: trx }).where('email', address).first()
    if (!user || user.emailVerifiedAt || !user.password) return

    const resets = new PasswordResetManager()
    if (await resets.issuedRecently(user)) return

    await this.sendVerification(user)
  }

  async verifyEmail(token: string) {
    return new PasswordResetManager().confirmEmail(token)
  }

  /** Mailed after the transaction commits, for InviteUser's reason. */
  private async sendVerification(user: User) {
    const resets = new PasswordResetManager()
    const issued = await resets.issue(user, 'verify')

    transactionService.getTransaction().after('commit', () => {
      resets.sendVerification(user, issued).catch((error) => {
        logger.error({ err: error, userId: user.id }, 'failed to send the confirmation mail')
      })
    })
  }

  async login(payload: unknown) {
    const { email, password } = await loginValidator.validate(payload)

    /*
     * An invited account has no password yet, and handing null to the hasher
     * raises an internal error rather than a rejection. It is answered exactly
     * like a wrong password, so the form cannot be used to tell an account
     * that exists but is unclaimed from one that does not exist at all.
     */
    const invited = await User.query({ client: transactionService.getTransaction() })
      .where('email', email)
      .whereNull('password')
      .first()
    if (invited) throw new errors.E_INVALID_CREDENTIALS('Invalid user credentials')

    const user = await User.verifyCredentials(email, password)
    if (!user.emailVerifiedAt) throw new EmailNotVerifiedException()

    const token = await User.accessTokens.create(user)
    await this.recordSignIn(user, 'password')

    return { user, token }
  }

  /**
   * Lets somebody in to look around, on the account everybody shares.
   *
   * No credential is asked for and none exists, so there is nothing here to
   * guess at: the account is reachable only through this method, and what it
   * can do is decided by GuestMiddleware rather than by anything it holds.
   */
  async guest() {
    const user = await User.query({ client: transactionService.getTransaction() })
      .where('email', GUEST_EMAIL)
      .where('isGuest', true)
      .firstOrFail()

    const token = await User.accessTokens.create(user)
    await this.recordSignIn(user, 'guest')

    return { user, token }
  }

  /**
   * That somebody got in, and how. Nothing else, on purpose.
   *
   * No address and no agent string: the question this answers is whether the
   * guest door is used at all, and an address answers "who" instead - a
   * different question, with a duty of care attached that a counter does not
   * need to take on.
   */
  async recordSignIn(user: User, kind: SignInKind) {
    await SignIn.create({ userId: user.id, kind }, { client: transactionService.getTransaction() })
  }

  async logout(user: User) {
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
  }

  /**
   * Null and empty are not the same answer: null is a user who has never set a
   * scope and should get the client's defaults, an empty array is one who
   * cleared the bar on purpose and should not have them put back.
   */
  getScope(user: User): ListFilter[] | null {
    return user.scopeFilters === null ? null : scopeOnly(user.scopeFilters)
  }

  /**
   * Takes the same encoded `q` the lists travel in, so the client stores what it
   * already had to build rather than a second spelling of it, and a malformed
   * one decodes to an empty scope instead of throwing.
   */
  async saveScope(user: User, rawQuery: unknown): Promise<ListFilter[]> {
    const filters = scopeOnly(decodeListQuery(rawQuery).filters)
    user.scopeFilters = filters
    await user.useTransaction(transactionService.getTransaction()).save()
    return filters
  }
}

/** Enforced here and not only in the client; see STICKY_SCOPE_FIELDS. */
function scopeOnly(filters: ListFilter[]): ListFilter[] {
  const allowed = new Set<string>(STICKY_SCOPE_FIELDS)
  return filters.filter((filter) => allowed.has(filter.field))
}
