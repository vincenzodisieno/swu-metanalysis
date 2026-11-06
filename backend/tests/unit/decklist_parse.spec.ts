import { test } from '@japa/runner'
import { parseDecklist } from '#constants/decklist'

test.group('Reading a pasted list', () => {
  test('headings split leader, base, deck and sideboard', ({ assert }) => {
    const result = parseDecklist(
      [
        'Leader:',
        '1 Wicket | Few Greater Battles to Fight',
        'Base',
        '1 Verdant Fortress',
        'Main Deck (50)',
        '3 Captain Tarpals | Grand Army Captain',
        '2x Ant Droid',
        'Sideboard',
        'Arvel Skeen x2',
      ].join('\n')
    )
    assert.isTrue(result.ok)
    if (!result.ok) return
    assert.equal(result.deck.leader?.name, 'Wicket | Few Greater Battles to Fight')
    assert.equal(result.deck.base?.name, 'Verdant Fortress')
    assert.deepEqual(
      result.deck.main.map((slot) => [slot.quantity, slot.name]),
      [
        [3, 'Captain Tarpals | Grand Army Captain'],
        [2, 'Ant Droid'],
      ]
    )
    assert.deepEqual(result.deck.side, [{ name: 'Arvel Skeen', id: null, quantity: 2 }])
  })

  test('swudb JSON reads as ids and counts', ({ assert }) => {
    const result = parseDecklist(
      JSON.stringify({
        metadata: { name: 'x' },
        leader: { id: 'SOR_017', count: 1 },
        base: { id: 'TWI_029', count: 1 },
        deck: [
          { id: 'SOR_203', count: 3 },
          { id: 'nonsense', count: 3 },
        ],
        sideboard: [{ id: 'SHD_055', count: 1 }],
      })
    )
    assert.isTrue(result.ok)
    if (!result.ok) return
    assert.equal(result.deck.leader?.id, 'SOR_017')
    assert.deepEqual(result.deck.main, [{ name: null, id: 'SOR_203', quantity: 3 }])
    assert.lengthOf(result.deck.side, 1)
  })

  test('nothing, or nothing that looks like a list, is said so', ({ assert }) => {
    assert.deepEqual(parseDecklist('   '), { ok: false, reason: 'empty' })
    assert.deepEqual(parseDecklist('{ not json'), { ok: false, reason: 'unreadable' })
    assert.deepEqual(parseDecklist('Deck\nSideboard'), { ok: false, reason: 'unreadable' })
  })
})
