import { column } from '@adonisjs/lucid/orm'
import { SocialPostSchema } from '#database/schema'
import type { SocialKind, SocialPlace, SocialSlide, SocialState } from '#constants/social'

const json = { prepare: (value: unknown) => JSON.stringify(value) }

/** One post, or one story, of the Instagram page; see SocialManager. */
export default class SocialPost extends SocialPostSchema {
  declare place: SocialPlace
  declare kind: SocialKind
  declare state: SocialState

  @column(json)
  declare slides: SocialSlide[]

  @column(json)
  declare subjects: string[]
}
