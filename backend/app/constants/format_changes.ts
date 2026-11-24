/**
 * What a change to a format can do to a card.
 *
 * Named after what the publisher calls them rather than collapsed into
 * banned/legal: a suspension is announced as temporary and has been lifted
 * before, and recording it as a ban would lose the distinction the moment
 * someone asks why a card came back.
 *
 * `release` is the one that names a set rather than a card: an expansion that
 * joins the pool without starting a set of its own on the tournament listings.
 * Icons 2027 Edition went legal in the middle of Homeworlds, and the events
 * after it are still filed under HMW - so without a row here the set reads as
 * one pool when it was two, and nobody could ask for "only since Icons".
 */
export const FORMAT_CHANGE_KINDS = ['ban', 'suspension', 'restore', 'rotation', 'release'] as const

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
   * Nothing has closed this stretch yet: it is the current one.
   *
   * Its `to` is only the last event anybody has played so far, which moves every
   * weekend - so a reader who picks this period is asking for "from that ban
   * onwards", not for the fortnight that happened to be on record the day they
   * chose it. A closed period's two dates are both facts; an open one has one
   * fact and one running total, and only the client knows to stop treating the
   * second as a bound.
   */
  open: boolean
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
