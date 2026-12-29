import { test } from '@japa/runner'
import { changesFor, type ListedCard } from '#managers/deck_verdict_manager'
import type { SuggestedCard } from '#managers/deck_suggestion'
import { cardKey } from '#constants/cards'

const listed = (name: string, quantity = 3): ListedCard => ({ name, key: cardKey(name), quantity })

/** A card as the archetype's lists play it; `doubt` is what its sample leaves uncertain. */
function played(
  name: string,
  inclusion: number,
  { quantity = 3, edge = 0, doubt = 1 }: { quantity?: number; edge?: number; doubt?: number } = {}
): SuggestedCard {
  return {
    name,
    zone: 'main',
    quantity,
    reason: 'pillar',
    inclusion,
    decks: 20,
    games: 100,
    winPercentage: 50 + edge,
    edge,
    fieldEdge: edge,
    assured: edge - doubt,
  }
}

const names = (cards: { name: string; quantity: number }[]) =>
  cards.map((card) => `${card.quantity} ${card.name}`)

test.group('What the results would change in a list', () => {
  test('a card nearly everybody plays goes in, for one nobody does', ({ assert }) => {
    const changes = changesFor(
      [listed('Staple'), listed('Pet Card')],
      [played('Staple', 95), played('Missing Staple', 90)],
      6
    )

    assert.deepEqual(names(changes.add), ['3 Missing Staple'])
    assert.equal(changes.add[0].reason, 'pillar')
    assert.deepEqual(names(changes.cut), ['3 Pet Card'])
    assert.equal(changes.cut[0].reason, 'unplayed')
  })

  test('as many cards out as in, past those the list is short of', ({ assert }) => {
    const changes = changesFor(
      [listed('Staple'), listed('Pet Card')],
      [played('Staple', 95), played('Missing Staple', 90)],
      8
    )

    assert.deepEqual(names(changes.add), ['3 Missing Staple'])
    assert.deepEqual(names(changes.cut), ['1 Pet Card'], 'two of the three fill the empty slots')
  })

  test('copies short of what the others play are added', ({ assert }) => {
    const changes = changesFor(
      [listed('Staple', 1), listed('Pet Card', 2)],
      [played('Staple', 95)],
      3
    )

    assert.deepEqual(names(changes.add), ['2 Staple'])
    assert.equal(changes.add[0].reason, 'copies')
  })

  test('a choice is advised only when it clearly wins', ({ assert }) => {
    const main = [listed('Staple'), listed('Pet Card')]
    const likely = played('Likely', 40, { edge: 3, doubt: 5 })
    const clear = played('Clear', 40, { edge: 3, doubt: 1 })

    assert.lengthOf(changesFor(main, [played('Staple', 95), likely], 6).add, 0)
    assert.deepEqual(names(changesFor(main, [played('Staple', 95), clear], 6).add), ['3 Clear'])
  })

  test('the cards that clearly lose leave before the ones nobody plays', ({ assert }) => {
    const changes = changesFor(
      [listed('Pet Card'), listed('Loser')],
      [played('Missing Staple', 90), played('Loser', 40, { edge: -4, doubt: 1 })],
      6
    )

    assert.deepEqual(names(changes.cut), ['3 Loser'])
    assert.equal(changes.cut[0].reason, 'losing')
  })

  test('a list that already plays what wins is left alone', ({ assert }) => {
    const changes = changesFor([listed('Staple'), listed('Pet Card')], [played('Staple', 95)], 6)

    assert.deepEqual(changes, { add: [], cut: [] })
  })
})
