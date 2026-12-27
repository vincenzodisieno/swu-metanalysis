import { test } from '@japa/runner'
import { bandOf, movementOf, shrunkInterval } from '#managers/meta_manager'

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

test.group('Which way a deck is going', () => {
  // The lists of four equal weeks, weighed 1, 1/2, 1/4 and 1/8, against all alike.
  const weights = [1, 1 / 2, 1 / 4, 1 / 8]
  const spreadOf = (listsPerWeek: number) => {
    const total = weights.reduce((sum, weight) => sum + weight * listsPerWeek, 0)
    const squares = weights.reduce((sum, weight) => sum + weight ** 2 * listsPerWeek, 0)
    return squares / total ** 2 - 1 / (weights.length * listsPerWeek)
  }

  test('a change chance would not make is a movement', ({ assert }) => {
    const spread = spreadOf(700)
    const halved = { lists: 230, share: 0.083, recentShare: 0.06 }
    assert.equal(movementOf(halved, spread), 'down')
    assert.equal(movementOf({ ...halved, share: 0.06, recentShare: 0.083 }, spread), 'up')
  })

  test('the same change over few lists is not', ({ assert }) => {
    const few = { lists: 12, share: 0.083, recentShare: 0.06 }
    assert.equal(movementOf(few, spreadOf(35)), 'steady')
    assert.equal(movementOf({ ...few, lists: 4, recentShare: 0.5 }, spreadOf(700)), 'steady')
  })

  test('a single week moves nothing', ({ assert }) => {
    assert.equal(movementOf({ lists: 50, share: 0.08, recentShare: 0.08 }, 0), 'steady')
  })
})
