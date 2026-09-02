import { test } from '@japa/runner'
import { cardKey, cardNameKey } from '#constants/cards'

test.group('Normalising a card label', () => {
  test('a collector number glued to the front is not part of the name', ({ assert }) => {
    // How French and Spanish lists arrive: the printing's number, then the card.
    assert.equal(cardKey('135/257 Dark Maul, Se Venge Enfin'), cardKey('Dark Maul, Se Venge Enfin'))
    assert.equal(cardNameKey('138/252 Éclairs de Force'), cardNameKey('Éclairs de Force'))
  })

  test('digits that belong to the name survive', ({ assert }) => {
    // Two real cards, and neither prefix is a collector number.
    assert.equal(cardKey('0-0-0 | Translation and Torture'), 'o o o translation and torture')
    assert.equal(cardKey('HK-47 | Silent Assassin'), 'hk 47 silent assassin')
  })
})
