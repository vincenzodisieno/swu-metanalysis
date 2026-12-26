import { FeedbackSchema } from '#database/schema'
import type { FeedbackKind, FeedbackState } from '#constants/feedback'

export default class Feedback extends FeedbackSchema {
  static table = 'feedback'

  declare kind: FeedbackKind
  declare state: FeedbackState
}
