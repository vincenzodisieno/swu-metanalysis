import { test } from '@japa/runner'
import { bandOf, shrunkInterval } from '#managers/meta_manager'

const PRIOR = { mean: 0.5, strength: 40 }

test.group('Intervals and bands', () => {
  test('the interval is centred on the shrunk rate and narrows with evidence', ({ assert }) => {
    const small = shrunkInterval(6, 10, PRIOR)
    const large = shrunkInterval(600, 1000, PRIOR)
    const shrunk = (600 + 40 * 0.5) / (1000 + 40)

    assert.isBelow(large[1] - large[0], small[1] - small[0])
    assert.closeTo((large[0] + large[1]) / 2, shrunk * 100, 0.01)
  })

  test('a band needs the whole interval on one side of 50', ({ assert }) => {
    assert.equal(bandOf([50.5, 53], 400, 20), 'above')
    assert.equal(bandOf([46, 49.9], 400, 20), 'below')
    assert.equal(bandOf([49, 55], 400, 20), 'level')
    // Under the reading bar the interval is not even looked at.
    assert.equal(bandOf([60, 70], 12, 20), 'thin')
  })
})
