import { SocialChannelSchema } from '#database/schema'

/** The Discord channel posts and stories go to. Its webhook never leaves the backend. */
export default class SocialChannel extends SocialChannelSchema {
  protected static serializeExtras = false
}
