import { test } from '@japa/runner'
import { playedAs, renamedIn, type KnownRow, type StoredEntry } from '#managers/player_renames'

const row = (name: string, what: Partial<KnownRow> = {}): KnownRow => ({
  name,
  username: name,
  rank: 1,
  record: '5-2-0',
  decklistIds: [],
  playerId: null,
  ...what,
})

const entry = (playerId: number, what: Partial<StoredEntry> = {}): StoredEntry => ({
  playerId,
  rank: 1,
  record: '5-2-0',
  decklistId: null,
  ...what,
})

test.group('Who changed name since a tournament was imported', () => {
  test('the same decklist under a new name is the same person', ({ assert }) => {
    const rows = [row('SQT_ippoazzurro', { rank: 7, decklistIds: ['abc'] })]
    const [renamed] = renamedIn(rows, [entry(14450, { rank: 9, decklistId: 'abc' })])

    assert.equal(renamed.playerId, 14450)
    assert.equal(renamed.row.name, 'SQT_ippoazzurro')
    assert.isTrue(renamed.byDeck)
  })

  test('without a decklist it takes the same rank and the same record', ({ assert }) => {
    const [renamed] = renamedIn([row('New')], [entry(1), entry(2, { rank: 2 })])
    assert.equal(renamed.playerId, 1)
    assert.isFalse(renamed.byDeck)

    assert.lengthOf(renamedIn([row('New')], [entry(1, { record: '5-1-1' })]), 0)
    assert.lengthOf(renamedIn([row('New')], [entry(1, { rank: 2 })]), 0)
  })

  test('whoever kept their name is nobody else’s', ({ assert }) => {
    const rows = [row('Same', { playerId: 1 }), row('New', { rank: 2 })]
    assert.lengthOf(renamedIn(rows, [entry(1), entry(3, { rank: 3 })]), 0)
  })

  test('two candidates are none, and so are two claims on one player', ({ assert }) => {
    assert.lengthOf(renamedIn([row('New')], [entry(1), entry(2)]), 0)
    assert.lengthOf(renamedIn([row('New'), row('Newer')], [entry(1)]), 0)
  })

  test('a blank name is not a name', ({ assert }) => {
    assert.lengthOf(renamedIn([row('Unknown')], [entry(1)]), 0)
  })
})

test.group('Whether a player is an account', () => {
  const account = new Set([1, 2, 3, 4])

  test('melee may leave one tournament out of its list', ({ assert }) => {
    assert.isTrue(playedAs(account, [1, 2, 3]))
    assert.isTrue(playedAs(account, [1, 8]))
    assert.isFalse(playedAs(account, [1, 8, 9]))
  })

  test('nothing in common is somebody else, and an empty list says nothing', ({ assert }) => {
    assert.isFalse(playedAs(account, [8]))
    assert.isFalse(playedAs(new Set(), [1]))
    assert.isFalse(playedAs(account, []))
  })
})
