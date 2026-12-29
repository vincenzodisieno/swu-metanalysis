import { test } from '@japa/runner'
import { shrinkage, type Sample } from '#managers/meta_manager'
import { evidenceOf } from '#constants/rates'

// Spread well past what sampling alone would produce, so the strength is
// measured rather than capped.
const FIELD: Sample[] = [
  { successes: 70, trials: 100 },
  { successes: 30, trials: 100 },
  { successes: 110, trials: 200 },
  { successes: 40, trials: 100 },
  { successes: 120, trials: 200 },
]

test.group('shrinkage', () => {
  test('an expected rate equal to the field mean changes nothing', ({ assert }) => {
    const plain = shrinkage(FIELD)
    const centred = shrinkage(FIELD.map((s) => ({ ...s, expected: plain.mean })))

    assert.closeTo(centred.strength, plain.strength, 1e-9)
    assert.equal(centred.mean, plain.mean)
  })

  test('samples that sit on their own expected rate shrink as hard as allowed', ({ assert }) => {
    // Against one mean these differ; against their own rates they do not differ
    // at all, so there is nothing between them but sampling.
    const own = FIELD.map((s) => ({ ...s, expected: s.successes / s.trials }))

    assert.isBelow(shrinkage(FIELD).strength, shrinkage(own).strength)
    assert.equal(shrinkage(own).strength, Math.max(...FIELD.map((s) => s.trials)))
  })

  test('a young field keeps its clear results, which are the shortest matches', ({ assert }) => {
    // Pairs that met once, half of them ending 2-0 and half 2-1, beside a few that met often
    // and went one way.
    const met = (won: number, lost: number, matches: number): Sample => ({
      ...evidenceOf(won, lost),
      matches,
      expected: 0.5,
    })
    const young: Sample[] = []
    for (let i = 0; i < 20; i++) young.push(met(2, 0, 1), met(0, 2, 1), met(2, 1, 1), met(1, 2, 1))
    for (let i = 0; i < 2; i++) young.push(met(28, 12, 16), met(12, 28, 16))

    // With games as the only measure the 2-0 fall under the bar, and what is left looks even.
    const inGamesAlone = young.map((sample) => ({ ...sample, matches: undefined }))

    assert.equal(shrinkage(inGamesAlone).strength, evidenceOf(28, 12).trials)
    assert.isBelow(shrinkage(young).strength, 20)
  })
})
