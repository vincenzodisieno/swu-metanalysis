import { test } from '@japa/runner'
import { resolveField } from '#managers/field_manager'

const RELEVANCE = new Map([
  ['A||a', 40],
  ['B||b', 30],
  ['C||c', 20],
  ['D||d', 10],
])

const sum = (weights: Map<string, number>) => [...weights.values()].reduce((a, b) => a + b, 0)

test.group('resolveField', () => {
  test('with no spec the field is the scope its own', ({ assert }) => {
    const { weights, named, rest } = resolveField(RELEVANCE, null)
    assert.deepEqual([...weights], [...RELEVANCE])
    assert.deepEqual(named, ['A||a', 'B||b', 'C||c', 'D||d'])
    assert.equal(rest.weight, 0)
  })

  test('named decks keep their share and the rest fills what is left', ({ assert }) => {
    const { weights, rest } = resolveField(RELEVANCE, {
      decks: [{ leader: 'D', base: 'd', weight: 50 }],
      rest: true,
    })
    assert.closeTo(weights.get('D||d')!, 50, 1e-9)
    // A, B and C split the other half in their 40:30:20 proportion.
    assert.closeTo(weights.get('A||a')!, (50 * 40) / 90, 1e-9)
    assert.closeTo(weights.get('C||c')!, (50 * 20) / 90, 1e-9)
    assert.closeTo(rest.weight, 50, 1e-9)
    assert.closeTo(sum(weights), 100, 1e-9)
  })

  test('without the rest, the named decks fill the field on their own', ({ assert }) => {
    const { weights, named, rest } = resolveField(RELEVANCE, {
      decks: [
        { leader: 'A', base: 'a', weight: 30 },
        { leader: 'B', base: 'b', weight: 10 },
        { leader: 'C', base: 'c', weight: 0 },
      ],
      rest: false,
    })
    assert.closeTo(weights.get('A||a')!, 75, 1e-9)
    assert.closeTo(weights.get('B||b')!, 25, 1e-9)
    assert.equal(weights.get('C||c'), 0)
    assert.equal(weights.get('D||d') ?? 0, 0)
    assert.deepEqual(named, ['A||a', 'B||b'])
    assert.equal(rest.weight, 0)
  })

  test('named decks past a hundred leave nothing to the rest', ({ assert }) => {
    const { weights, rest } = resolveField(RELEVANCE, {
      decks: [
        { leader: 'A', base: 'a', weight: 80 },
        { leader: 'B', base: 'b', weight: 40 },
      ],
      rest: true,
    })
    assert.equal(rest.weight, 0)
    assert.closeTo(weights.get('A||a')!, (80 / 120) * 100, 1e-9)
    assert.closeTo(sum(weights), 100, 1e-9)
  })
})
