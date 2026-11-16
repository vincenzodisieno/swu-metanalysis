import { test } from '@japa/runner'
import { MAIN_DECK_SIZE, mainDeckSize } from '#constants/star_wars'

test.group('mainDeckSize', () => {
  test('reads the rule off the base, either way', ({ assert }) => {
    assert.equal(mainDeckSize({ text: 'Your minimum deck size is increased by 10 cards.' }), 60)
    assert.equal(mainDeckSize({ text: 'Your minimum deck size is decreased by 5 cards.' }), 45)
  })

  test('a base that says nothing about it, or no base at all, is fifty', ({ assert }) => {
    assert.equal(mainDeckSize({ text: 'Epic Action: Deal 2 damage to a unit.' }), MAIN_DECK_SIZE)
    assert.equal(mainDeckSize({ text: null }), MAIN_DECK_SIZE)
    assert.equal(mainDeckSize(null), MAIN_DECK_SIZE)
  })
})
