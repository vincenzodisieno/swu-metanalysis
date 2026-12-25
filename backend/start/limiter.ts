import limiter from '@adonisjs/limiter/services/main'

/**
 * The routes that can be reached without a session, and what each one costs an
 * attacker.
 *
 * Keyed by IP, which is what the limiter uses by default. It is the only
 * identifier these requests carry - keying on the submitted email would let
 * anyone lock a chosen account out of its own recovery by spending their
 * quota on it.
 */

/**
 * Logging in and signing up: a password guess costs one request.
 *
 * Loose enough that a person mistyping their password four times in a row
 * never meets it, tight enough that a dictionary run against one address is
 * not worth starting.
 */
export const throttleAuth = limiter.define('auth', () =>
  limiter.allowRequests(20).every('5 minutes')
)

/**
 * Password recovery, which is stricter because each accepted request sends
 * mail to somebody who did not ask for it.
 *
 * The per-account throttle in PasswordResetManager already stops one address
 * being mailed twice in a minute; this stops one sender working through a
 * list of addresses instead.
 */
export const throttleRecovery = limiter.define('recovery', () =>
  limiter.allowRequests(10).every('15 minutes')
)

/**
 * What a page reports about itself: its counts, and the errors it met.
 *
 * A page that fails in a loop, or somebody writing rubbish on purpose, stops here; a
 * reader who opens ten tabs does not notice.
 */
export const throttleUsage = limiter.define('usage', () =>
  limiter.allowRequests(120).every('1 minute')
)
