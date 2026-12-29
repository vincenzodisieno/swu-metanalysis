import app from '@adonisjs/core/services/app'
import User from '#models/user'
import UserManager from '#managers/user_manager'
import PasswordResetManager, { SETS_A_PASSWORD } from '#managers/password_reset_manager'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'
import {
  signupValidator,
  loginValidator,
  forgotPasswordValidator,
  resendVerificationValidator,
  resetPasswordValidator,
  verifyEmailValidator,
} from '#validators/user'
import { AUTH_COOKIE_NAME } from '#middleware/cookie_auth_middleware'

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: app.inProduction,
  path: '/',
  maxAge: '30d',
}

export default class AuthController {
  /** No session, no token, and one answer for every address; see UserManager.signup. */
  async signup({ request }: HttpContext) {
    const payload = await request.validateUsing(signupValidator)
    await new UserManager().signup(payload)

    return { message: 'Check your inbox: the way in is there' }
  }

  /**
   * Signs the account in on confirmation: the person has just proven they read
   * the mailbox and chose the password minutes ago, and a login form here would
   * verify nothing that has not already been verified.
   */
  async verifyEmail({ request, response, serialize }: HttpContext) {
    const { token } = await request.validateUsing(verifyEmailValidator)
    const user = await new UserManager().verifyEmail(token)
    if (!user) return response.badRequest({ message: 'This link is no longer valid' })

    const accessToken = await User.accessTokens.create(user)
    await new UserManager().recordSignIn(user, 'verify')
    const permissions = await user.loadPermissions()
    const tokenValue = accessToken.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  /** Answers the same way for every address; see UserManager.resendVerification. */
  async resendVerification({ request }: HttpContext) {
    const payload = await request.validateUsing(resendVerificationValidator)
    await new UserManager().resendVerification(payload)

    return { message: 'If that address is waiting on a confirmation, a link is on its way' }
  }

  /** No credential, no registration: see UserManager.guest. */
  async guest({ response, serialize }: HttpContext) {
    const { user, token } = await new UserManager().guest()
    const permissions = await user.loadPermissions()
    const tokenValue = token.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  async login({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(loginValidator)
    const manager = new UserManager()
    const { user, token } = await manager.login(payload)
    const permissions = await user.loadPermissions()
    const tokenValue = token.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  /**
   * Answers the same way whether or not the address is on file - see
   * UserManager.forgotPassword for why the alternative is an oracle.
   */
  async forgotPassword({ request }: HttpContext) {
    const payload = await request.validateUsing(forgotPasswordValidator)
    await new UserManager().forgotPassword(payload)

    return { message: 'If that address has an account, a link is on its way' }
  }

  /** Lets the page tell "this link is spent" from "this password is too short". */
  async checkResetToken({ params }: HttpContext) {
    const found = await new PasswordResetManager().verify(params.token, SETS_A_PASSWORD)

    return { data: { valid: found !== null, email: found?.user.email ?? null } }
  }

  /**
   * Logs the user straight in on success: they have just proven control of the
   * mailbox and typed a password, and sending them to a login form to type it
   * again is a step that verifies nothing.
   */
  async resetPassword({ request, response, serialize }: HttpContext) {
    const payload = await request.validateUsing(resetPasswordValidator)
    const user = await new UserManager().resetPassword(payload)
    if (!user) return response.badRequest({ message: 'This link is no longer valid' })

    const token = await User.accessTokens.create(user)
    const permissions = await user.loadPermissions()
    const tokenValue = token.value!.release()

    response.cookie(AUTH_COOKIE_NAME, tokenValue, AUTH_COOKIE_OPTIONS)

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
      token: tokenValue,
    })
  }

  async logout({ auth, response }: HttpContext) {
    const manager = new UserManager()
    await manager.logout(auth.getUserOrFail())
    response.clearCookie(AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS)

    return {
      message: 'Logged out successfully',
    }
  }

  async profile({ auth, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const permissions = await user.loadPermissions()

    return serialize({
      user: UserTransformer.transform(user),
      permissions: Array.from(permissions),
    })
  }
}
