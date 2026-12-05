import { test } from '@japa/runner'
import { bracketRanks, bracketStart, firstCut, type Pairing } from '#constants/bracket'

const match = (a: string, b: string, winner: string | null): Pairing<string> => ({
  players: [a, b],
  winner,
})

const seeds = 'ABCDEFGH'.split('')
const ranked = (order: string) => (player: string) => {
  const at = order.indexOf(player)
  return at === -1 ? null : at + 1
}

/** A top 8 seeded A to H, and whoever the final goes to. */
const topEight = (champion: string | null) => [
  [match('A', 'H', 'A'), match('D', 'E', 'D'), match('B', 'G', 'B'), match('C', 'F', 'C')],
  [match('A', 'D', 'A'), match('B', 'C', 'B')],
  [match('A', 'B', champion)],
]

const asObject = (ranks: Map<string, number> | null) =>
  ranks ? Object.fromEntries([...ranks].sort(([a], [b]) => a.localeCompare(b))) : null

test.group('Bracket ranks', () => {
  test('the final decides first and second when the standings are a round old', ({ assert }) => {
    // Utrecht: imported after the final, before melee recomputed its standings,
    // so the top seed sat first whoever won.
    const ranks = bracketRanks(topEight('B'), ranked('ABCDEFGH'))

    assert.deepEqual(asObject(ranks), { A: 2, B: 1, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8 })
  })

  test('final standings come back as they are', ({ assert }) => {
    const ranks = bracketRanks(topEight('B'), ranked('BACDEFGH'))

    assert.deepEqual(asObject(ranks), { A: 2, B: 1, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8 })
  })

  test('a semifinal loser goes above every quarterfinal loser', ({ assert }) => {
    // Standings read after the quarterfinals: E knocked D out, and still sat
    // under them.
    const rounds = [
      [match('A', 'H', 'A'), match('C', 'G', 'C'), match('D', 'E', 'E'), match('F', 'B', 'B')],
      [match('A', 'C', 'A'), match('E', 'B', 'B')],
      [match('A', 'B', 'A')],
    ]

    assert.deepEqual(asObject(bracketRanks(rounds, ranked('ABCDEFGH'))), {
      A: 1,
      B: 2,
      C: 3,
      D: 5,
      E: 4,
      F: 6,
      G: 7,
      H: 8,
    })
  })

  test('an unreported final leaves the finalists in the standings order', ({ assert }) => {
    const ranks = bracketRanks(topEight(null), ranked('BACDEFGH'))

    assert.equal(ranks?.get('B'), 1)
    assert.equal(ranks?.get('A'), 2)
  })

  test('a gap in the ranks is traded, never filled', ({ assert }) => {
    // Somebody ranked fifth declined the cut and the ninth played instead: the
    // cut holds ranks 1-4 and 6-9, and that is what it keeps.
    const order = 'ABCDXEFGH'
    const ranks = bracketRanks(topEight('A'), ranked(order))

    assert.sameMembers([...ranks!.values()], [1, 2, 3, 4, 6, 7, 8, 9])
    assert.isFalse([...ranks!.keys()].includes('X'))
  })

  test('a cut player without a rank leaves the event alone', ({ assert }) => {
    assert.isNull(bracketRanks(topEight('B'), ranked('ABCDEFG')))
  })
})

test.group('Bracket start', () => {
  test('an event that ended in swiss has no cut', ({ assert }) => {
    const swiss = [
      [match('A', 'B', 'A'), match('C', 'D', 'C'), match('E', 'F', 'E'), match('G', 'H', 'G')],
      [match('A', 'C', 'A'), match('E', 'G', null), match('B', 'D', 'B'), match('F', 'H', 'F')],
    ]

    assert.isNull(bracketStart(swiss))
  })

  test('a last swiss round of eight matches is not a top 16', ({ assert }) => {
    // Sixteen players: the count alone reads the last swiss round as a cut. It
    // is not one, because A lost it and still made the top 8.
    const others = 'IJKLMNOP'.split('')
    const swiss = seeds.map((seed, i) => match(seed, others[i], seed === 'A' ? others[i] : seed))

    assert.equal(bracketStart([swiss, ...topEight('A')]), 1)
  })

  test('a lone final is not a cut', ({ assert }) => {
    assert.isNull(bracketStart([[match('A', 'B', 'A')]]))
  })
})

/** A swiss round of `count` players, A to H first so they can go on to the top 8. */
const swiss = (count: number) => {
  const players = [...seeds, ...Array.from({ length: count }, (_, i) => `P${i}`)].slice(0, count)
  const round: Pairing<string>[] = []
  for (let i = 0; i + 1 < players.length; i += 2) {
    round.push(match(players[i], players[i + 1], players[i]))
  }
  return round
}

test.group('First cut', () => {
  test('day 2 is the first round that halves the room', ({ assert }) => {
    // The structure names one round too few for day 1, as one Galactic Open's
    // did: the rounds decide, not the declaration.
    const rounds = [swiss(40), swiss(38), swiss(36), swiss(10), swiss(10), ...topEight('A')]

    assert.equal(firstCut(rounds, 'Day 1 : 2 Rounds Swiss / Day 2 : 2 Rounds Swiss + Top8'), 10)
  })

  test('a one-day event is cut at its top cut', ({ assert }) => {
    const rounds = [swiss(30), swiss(28), swiss(26), ...topEight('A')]

    assert.equal(firstCut(rounds, '3 Rounds Swiss + Top8'), 8)
  })

  test('at a small event the bracket comes before any halving', ({ assert }) => {
    // Twelve players into a top 8 halve nothing; the semifinal would.
    const rounds = [swiss(12), swiss(12), swiss(12), ...topEight('A')]

    assert.equal(firstCut(rounds, '3 Rounds Swiss + Top8'), 8)
  })

  test('the declared top cut stands in when its pairings are missing', ({ assert }) => {
    assert.equal(firstCut([swiss(30), swiss(28)], '2 Rounds Swiss + Top4'), 4)
  })

  test('a round listed but not played yet is no cut', ({ assert }) => {
    const rounds = [swiss(30), swiss(28), [], [], []]

    assert.equal(firstCut(rounds, '3 Rounds Swiss + Top8'), 8)
  })

  test('an event played in swiss alone has no cut', ({ assert }) => {
    assert.isNull(firstCut([swiss(30), swiss(28), swiss(27)], '3 Rounds Swiss'))
  })
})
