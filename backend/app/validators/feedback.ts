import vine from '@vinejs/vine'
import {
  FEEDBACK_KINDS,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_STATES,
  FEEDBACK_TITLE_MAX,
} from '#constants/feedback'

export const sendFeedbackValidator = vine.create({
  kind: vine.enum(FEEDBACK_KINDS),
  message: vine.string().trim().minLength(5).maxLength(FEEDBACK_MESSAGE_MAX),
  /** Only for whoever wants an answer. */
  contact: vine.string().trim().email().maxLength(254).nullable().optional(),
  path: vine.string().trim().maxLength(300).nullable().optional(),
  /** A field no person sees: whatever fills it in is a program. */
  website: vine.string().maxLength(300).optional(),
})

/** An empty title takes the item off the public list. */
export const answerFeedbackValidator = vine.create({
  state: vine.enum(FEEDBACK_STATES),
  title: vine.string().trim().maxLength(FEEDBACK_TITLE_MAX).nullable(),
})

export const voteFeedbackValidator = vine.create({ wanted: vine.boolean() })
