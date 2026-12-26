/** What a reader may be writing about. */
export const FEEDBACK_KINDS = ['bug', 'idea'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

/**
 * Where an item stands. `new` is one nobody has answered yet; the others are the answer,
 * and what the public list says beside it.
 */
export const FEEDBACK_STATES = ['new', 'planned', 'done', 'declined'] as const
export type FeedbackState = (typeof FEEDBACK_STATES)[number]

export const FEEDBACK_MESSAGE_MAX = 4_000
export const FEEDBACK_TITLE_MAX = 160
