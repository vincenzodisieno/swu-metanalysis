import { test } from '@japa/runner'
import { cardKey, cardNameKey } from '#constants/cards'

test.group('Normalising a card label', () => {
  test('a collector number glued to the front is not part of the name', ({ assert }) => {
    // How French and Spanish lists arrive: the printing's number, then the card.
    assert.equal(cardKey('135/257 Dark Maul, Se Venge Enfin'), cardKey('Dark Maul, Se Venge Enfin'))
    assert.equal(cardNameKey('138/252 Éclairs de Force'), cardNameKey('Éclairs de Force'))
  })

  test('a full citation in front of the name is dropped whole', ({ assert }) => {
    // Set, language, collector number, rarity - then the card.
    assert.equal(cardKey('SOR\u2022FR - 072/252 - U - Retranch\u00e9'), cardKey('Retranch\u00e9'))
    assert.equal(cardKey('TWI\u00b7IT - 015/262 - R - Ombra'), cardKey('Ombra'))
  })

  test('a dash inside a name is not a citation', ({ assert }) => {
    assert.equal(cardKey('Obi-Wan Kenobi | Following Fate'), 'obi wan kenobi following fate')
  })

  test('digits that belong to the name survive', ({ assert }) => {
    // Two real cards, and neither prefix is a collector number.
    assert.equal(cardKey('0-0-0 | Translation and Torture'), 'o o o translation and torture')
    assert.equal(cardKey('HK-47 | Silent Assassin'), 'hk 47 silent assassin')
  })
})
