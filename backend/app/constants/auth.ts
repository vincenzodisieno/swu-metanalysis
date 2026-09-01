/**
 * Why a one-time link exists, which is also how long it may live.
 *
 * An invitation is handed to someone who is not waiting at their inbox - it
 * has to survive a weekend. A reset is asked for by someone standing at the
 * form, so a short life costs them nothing and shrinks the window in which a
 * leaked mailbox is a live account. A confirmation sits between the two: the
 * person has just signed up, but the mail can land in a spam folder they look
 * in tomorrow.
 */
export const PASSWORD_TOKEN_TYPES = ['invite', 'reset', 'verify'] as const

export type PasswordTokenType = (typeof PASSWORD_TOKEN_TYPES)[number]

export const PASSWORD_TOKEN_TTL_HOURS: Record<PasswordTokenType, number> = {
  invite: 72,
  reset: 1,
  verify: 24,
}
