/**
 * One match of a round, read only for who sat at it and who went through.
 * `winner` is null for a draw, a bye, or a match nobody has reported yet.
 */
export type Pairing<K> = { players: [K | null, K | null]; winner: K | null }

/**
 * Where the single-elimination top cut begins, or null when an event has none.
 *
 * Read off the shape of the rounds rather than their names: melee calls most
 * cut rounds "Round 9", "Round 10", like the swiss in front of them. A bracket
 * ends on one match, the round before it is two, then four, each exactly twice
 * the next - and everyone at a bracket round won their match in the round
 * before it. The second half is what the count alone misses: a sixteen-player
 * event's last swiss round is eight matches, exactly a top 16 in front of a top
 * 8, but some of the eight who go on to the cut lost that round, which no
 * bracket allows.
 *
 * One match on its own is a final nobody had to play for: two rounds is the
 * least that counts as a cut.
 */
export function bracketStart<K>(rounds: Pairing<K>[][]): number | null {
  const last = rounds.length - 1
  if (last < 0 || rounds[last].length !== 1) return null

  let first = last
  while (first > 0 && feeds(rounds[first - 1], rounds[first])) first -= 1

  return last - first < 1 ? null : first
}

function feeds<K>(before: Pairing<K>[], after: Pairing<K>[]): boolean {
  if (before.length !== after.length * 2) return false

  const through = new Set(before.map((pairing) => pairing.winner))
  return after.every((pairing) =>
    pairing.players.every((player) => player !== null && through.has(player))
  )
}

/**
 * The cut's players in the order the bracket finished them, each given one of
 * the ranks the group already holds.
 *
 * This exists for the event whose final has been played but whose standings
 * melee has not yet recomputed: the only standings on offer are a round old,
 * and they rank the top seed first whoever won the final. The matches are
 * facts the standings are only derived from, so the cut is reordered by them -
 * the champion, then the other finalist, then those out in the semifinals, and
 * so on - and within a group knocked out at the same round, the standings
 * decide, as melee's own final standings do.
 *
 * The ranks are shuffled among the cut and never invented: everyone below it
 * keeps theirs, and on standings that are already final this returns every
 * player's own rank. A final nobody has reported leaves both finalists in the
 * standings' order.
 *
 * Null when there is no cut, or a player in it has no rank to trade.
 */
export function bracketRanks<K>(
  rounds: Pairing<K>[][],
  rankOf: (player: K) => number | null
): Map<K, number> | null {
  const start = bracketStart(rounds)
  if (start === null) return null

  // The size of the round a player was last seen in; the champion alone goes
  // one better, as the only player who won the last one.
  const out = new Map<K, number>()
  for (const round of rounds.slice(start)) {
    for (const pairing of round) {
      for (const player of pairing.players) {
        if (player !== null) out.set(player, round.length)
      }
    }
  }
  const champion = rounds[rounds.length - 1][0].winner
  if (champion !== null) out.set(champion, 0)

  const players = [...out.keys()]
  const ranks = players.map(rankOf)
  if (ranks.some((rank) => rank === null)) return null

  const rank = new Map(players.map((player, i) => [player, ranks[i] as number]))
  const pool = [...rank.values()].sort((a, b) => a - b)
  const finished = players.sort((a, b) => out.get(a)! - out.get(b)! || rank.get(a)! - rank.get(b)!)

  return new Map(finished.map((player, i) => [player, pool[i]]))
}
