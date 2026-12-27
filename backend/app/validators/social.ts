import vine from '@vinejs/vine'
import { CAPTION_LIMIT, FEED_SLOTS } from '#constants/social'

/** Out by hand and turned down are said here; only the job says a post failed. */
export const answerSocialPostValidator = vine.create({
  state: vine.enum(['ready', 'published', 'skipped'] as const).optional(),
  caption: vine.string().trim().minLength(1).maxLength(CAPTION_LIMIT).optional(),
})

const day = () => vine.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** Without an hour, everything the day has to say: its posts and its stories. */
export const composeSocialPostValidator = vine.create({
  day: day(),
  slot: vine.enum(FEED_SLOTS).optional(),
})

export const publishSocialDayValidator = vine.create({ day: day() })

export const connectSocialAccountValidator = vine.create({
  token: vine.string().trim().minLength(20).maxLength(1_000),
})
