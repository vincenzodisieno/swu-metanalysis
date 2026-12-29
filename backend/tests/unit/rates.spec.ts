import { test } from '@japa/runner'
import { evidenceOf, matchRateFor, winPercentageOf } from '#constants/rates'

test.group('Win rates', () => {
  test('a rate is over the games somebody won', ({ assert }) => {
    // Two matches, 2-1 and 2-0.
    assert.equal(winPercentageOf(4, 1), 80)
  })

  test('drawing often moves nobody away from their rate', ({ assert }) => {
    const twoWins = { won: 4, lost: 2 }
    const alsoOneAll = { won: twoWins.won + 1, lost: twoWins.lost + 1 }
    // A 1-1 is a game each, so an even player stays even whatever they draw.
    assert.equal(winPercentageOf(3 + 1, 3 + 1), winPercentageOf(3, 3))
    assert.isAbove(winPercentageOf(alsoOneAll.won, alsoOneAll.lost)!, 60)
  })

  test('without a game won or lost there is no rate, not a rate of zero', ({ assert }) => {
    assert.isNull(winPercentageOf(0, 0))
  })

  test('three games of a match weigh less than three games of three', ({ assert }) => {
    const { successes, trials } = evidenceOf(2, 1)
    assert.isBelow(trials, 3)
    assert.closeTo(successes / trials, 2 / 3, 1e-9)
  })

  test('who wins more games than they lose wins even more matches', ({ assert }) => {
    assert.closeTo(matchRateFor(0.5), 0.5, 1e-9)
    assert.isAbove(matchRateFor(0.55), 0.55)
    assert.isBelow(matchRateFor(0.45), 0.45)
  })
})
