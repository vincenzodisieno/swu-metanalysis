import { test } from '@japa/runner'
import { matchResult, recordsFromOriginals, type Winner } from '#constants/matches'

const original = (entryId: number | null, opponentEntryId: number | null, winner: Winner) => ({
  entryId,
  opponentEntryId,
  winner,
})

test.group('Match record', () => {
  test('a bye is a win even when stored as a draw', ({ assert }) => {
    assert.equal(matchResult({ winner: 'draw', opponentEntryId: null }), 'win')
    assert.equal(matchResult({ winner: 'player', opponentEntryId: null }), 'win')
  })

  test('a played round reads its winner', ({ assert }) => {
    assert.equal(matchResult({ winner: 'player', opponentEntryId: 2 }), 'win')
    assert.equal(matchResult({ winner: 'opponent', opponentEntryId: 2 }), 'loss')
    assert.equal(matchResult({ winner: 'draw', opponentEntryId: 2 }), 'draw')
  })

  test('each original row counts once for each side', ({ assert }) => {
    const records = recordsFromOriginals([
      original(1, null, 'draw'),
      original(1, 2, 'player'),
      original(2, 3, 'opponent'),
      original(3, 1, 'draw'),
    ])

    assert.deepEqual(records.get(1), { wins: 2, losses: 0, draws: 1 })
    assert.deepEqual(records.get(2), { wins: 0, losses: 2, draws: 0 })
    assert.deepEqual(records.get(3), { wins: 1, losses: 0, draws: 1 })
  })

  test('an entry no round names has no record', ({ assert }) => {
    assert.isUndefined(recordsFromOriginals([original(1, 2, 'player')]).get(9))
  })
})
