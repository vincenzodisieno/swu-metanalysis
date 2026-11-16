import { test } from '@japa/runner'
import { shrinkage, type Sample } from '#managers/meta_manager'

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
})
