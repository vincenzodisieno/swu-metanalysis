/**
 * The one rule behind every win rate of the site: games won over games won and lost.
 *
 * Games and not matches, because they say more: a 2-1 and a 2-0 are the same match won, and
 * not the same matchup. A result stays in matches - three points for one won, one for a
 * draw, the record beside a name - because that is how a tournament counts it.
 *
 * What is drawn is left out, so drawing often moves nobody's rate either way. A match that
 * ends 1-1 has already said what it had to: one game won and one lost. One the players agree
 * to draw without sitting down says nothing, and half a win for each of its games dragged
 * everybody who did it toward fifty.
 */
export function winRate(won: number, lost: number): number | null {
  const decided = won + lost
  return decided > 0 ? won / decided : null
}

/** The same rate as a percentage, the way every answer carries it. */
export function winPercentageOf(won: number, lost: number): number | null {
  const rate = winRate(won, lost)
  return rate === null ? null : Number((rate * 100).toFixed(2))
}

/**
 * Games as evidence, for whatever weighs a rate by how much is behind it.
 *
 * The games of one match share its players, their lists and their day, so three of them say
 * less than three from different matches. Over the four hundred thousand matches of the
 * archive a deck's results spread 1.15 times as much as independent games would.
 */
export function evidenceOf(won: number, lost: number): { successes: number; trials: number } {
  return { successes: won / GAMES_ALIKE, trials: (won + lost) / GAMES_ALIKE }
}

const GAMES_ALIKE = 1.15

/**
 * How often a best of three is won by whoever wins this share of its games, for the
 * questions that are about matches: how a day of eight rounds is likely to end.
 */
export const matchRateFor = (gameRate: number): number => gameRate * gameRate * (3 - 2 * gameRate)
