import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

export const EMAIL_NOT_VERIFIED_CODE = 'E_EMAIL_NOT_VERIFIED'

/**
 * The password was right and the address has not been confirmed.
 *
 * A distinct error rather than the credentials one because the answer is
 * distinct: this person needs the confirmation mail again, not another guess at
 * their password. It says nothing an attacker could not already learn - they
 * had to type the correct password to reach it.
 *
 * The body is written here rather than left to the default handler, because the
 * login form branches on the code and the default shape carries only a message.
 */
export default class EmailNotVerifiedException extends Exception {
  static status = 403
  static code = EMAIL_NOT_VERIFIED_CODE

  constructor() {
    super('Confirm your address from the mail we sent before signing in')
  }

  async handle(error: this, ctx: HttpContext) {
    return ctx.response
      .status(error.status)
      .send({ errors: [{ message: error.message, code: EMAIL_NOT_VERIFIED_CODE }] })
  }
}
