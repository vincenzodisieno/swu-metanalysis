import { SocialAccountSchema } from '#database/schema'

/** The Instagram account posts go to. The token never leaves the backend. */
export default class SocialAccount extends SocialAccountSchema {
  protected static serializeExtras = false
}
