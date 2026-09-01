/**
 * What a change to a format can do to a card.
 *
 * Named after what the publisher calls them rather than collapsed into
 * banned/legal: a suspension is announced as temporary and has been lifted
 * before, and recording it as a ban would lose the distinction the moment
 * someone asks why a card came back.
 */
export const FORMAT_CHANGE_KINDS = ['ban', 'suspension', 'restore', 'rotation'] as const

export type FormatChangeKind = (typeof FORMAT_CHANGE_KINDS)[number]

/**
 * A stretch of time in which the legal pool did not move, for one format.
 *
 * Derived rather than stored: the changes are the facts, and a period is what
 * falls between two of them. Storing periods as well would be storing the same
 * truth twice, and the two would drift the first time a date was corrected.
 */
export type FormatPeriod = {
  /** Stable across reloads so a stored scope can find its label again. */
  id: string
  format: string
  set: string
  /** Inclusive, ISO date. */
  from: string
  /** Inclusive, ISO date. The last day before the next change, or the last event on record. */
  to: string
  /**
   * The cards whose change opened this stretch, or null for the first one,
   * which nothing opened - the set did.
   *
   * The label the reader sees is built from this and the two dates, in the
   * browser: a date has to be written the way the rest of the interface writes
   * one, and only the client knows which language that is.
   */
  openedBy: string | null
}
