/**
 * How somebody got in, which is the only thing recorded about it.
 *
 * `guest` is the one the count exists for: it is the door with no account
 * behind it, and whether anyone uses it decides whether it is worth keeping.
 */
export const SIGN_IN_KINDS = ['password', 'guest', 'verify', 'reset'] as const

export type SignInKind = (typeof SIGN_IN_KINDS)[number]

/** The address the shared guest account is seeded under; see the seeder. */
export const GUEST_EMAIL = 'guest@metanalysis.local'
