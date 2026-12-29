/**
 * Whether something seen `seen` times out of `drawn` is more, or less, than its share of the
 * field would have given by itself. Null when chance explains it.
 *
 * `field` is how many lists that share was read over: a share of 8% out of twenty lists is
 * itself uncertain, so the count it leads to spreads more than a coin's would (a
 * beta-binomial, where a share known for certain gives a plain binomial).
 */
export function beyondChance(
  { seen, drawn }: { seen: number; drawn: number },
  { share, field }: { share: number; field: number }
): 'more' | 'less' | null {
  const chances = chancesOfEachCount(drawn, share * field + PRIOR, (1 - share) * field + PRIOR)

  let upTo = 0
  for (let count = 0; count <= seen; count += 1) upTo += chances[count]
  const atLeast = 1 - upTo + chances[seen]

  if (atLeast < UNLIKELY) return 'more'
  return upTo < UNLIKELY ? 'less' : null
}

/** The chance of seeing it 0, 1, 2... times, from the lists with it and those without. */
function chancesOfEachCount(drawn: number, withIt: number, without: number): number[] {
  // In logarithms: a thousand lists without something three in four play is a chance too
  // small for a number to hold.
  let logarithm = 0
  for (let list = 0; list < drawn; list += 1) {
    logarithm += Math.log((without + list) / (withIt + without + list))
  }

  const chances = [Math.exp(logarithm)]
  for (let count = 0; count < drawn; count += 1) {
    const combinations = (drawn - count) / (count + 1)
    logarithm += Math.log((combinations * (withIt + count)) / (without + drawn - count - 1))
    chances.push(Math.exp(logarithm))
  }
  return chances
}

/** Half a list on each side: nothing was ever seen in no list, or in all of them, for sure. */
const PRIOR = 0.5
/** One in a hundred: a room holds dozens of decks, and at five some always stand out by luck. */
const UNLIKELY = 0.01
