import { test } from '@japa/runner'
import { inGroups } from '#constants/deck_groups'

const listed = (name: string, type: string, cost: number | null, arenas: string[] = []) => ({
  name,
  card: { type, arenas, cost },
})

test.group('inGroups', () => {
  test('ground units, space units, events and upgrades, each from the cheapest up', ({
    assert,
  }) => {
    const groups = inGroups([
      listed('Condemn', 'Upgrade', 3),
      listed('Devastator', 'Unit', 8, ['Space']),
      listed('Pre Vizsla', 'Unit', 8, ['Ground']),
      listed('Torrent', 'Event', 2),
      listed('Marrok', 'Unit', 3, ['Ground']),
      listed('Arvel Skeen', 'Unit', 3, ['Ground']),
    ])
    assert.deepEqual(
      groups.map(({ group, cards }) => [group, ...cards.map((card) => card.name)]),
      [
        ['ground', 'Arvel Skeen', 'Marrok', 'Pre Vizsla'],
        ['space', 'Devastator'],
        ['event', 'Torrent'],
        ['upgrade', 'Condemn'],
      ]
    )
  })

  test('a card the catalog does not know comes last', ({ assert }) => {
    const groups = inGroups([{ name: 'Mystery', card: null }, listed('Torrent', 'Event', 2)])
    assert.deepEqual(
      groups.map(({ group }) => group),
      ['event', 'other']
    )
  })
})
