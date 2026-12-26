import { test } from '@japa/runner'
import { weeklyDescription } from '#services/discord_service'

const REPORT = {
  week: '2026-08-24',
  weekend: '2026-08-29',
  tournaments: 23,
  entries: 920,
  archetypes: [
    {
      leader: 'Cad Bane',
      base: 'Vigilance',
      metaPercentage: 17.3,
      winPercentage: 57.6,
      metaDelta: 2.4,
    },
    { leader: 'Krennic', base: 'Vigilance', metaPercentage: 6, winPercentage: 54, metaDelta: -1.1 },
    {
      leader: 'Mandalorian',
      base: 'Colossus',
      metaPercentage: 4.6,
      winPercentage: 54.5,
      metaDelta: null,
    },
    { leader: 'Fourth Deck', base: 'Command', metaPercentage: 3, winPercentage: 50, metaDelta: 0 },
  ],
  winner: { playerName: 'BN_TeeMouse', leader: 'Dedra Meero', base: 'Colossus', players: 78 },
}

test.group('Weekly announcement', () => {
  test('leads with the size of the weekend and who won it', ({ assert }) => {
    const text = weeklyDescription(REPORT)

    assert.include(text, '**23** tournaments')
    assert.include(text, '**920** entries')
    assert.include(text, 'BN_TeeMouse')
    assert.include(text, '78 players')
  })

  test('three decks, not the whole table', ({ assert }) => {
    const text = weeklyDescription(REPORT)

    assert.include(text, 'Cad Bane')
    assert.include(text, 'Krennic')
    assert.include(text, 'Mandalorian')
    // The post is a reason to open the page, not a copy of it.
    assert.notInclude(text, 'Fourth Deck')
  })

  test('the change is signed, and a deck nobody played is new rather than +0', ({ assert }) => {
    const text = weeklyDescription(REPORT)

    assert.include(text, '(+2.4)')
    assert.include(text, '(-1.1)')
    assert.include(text, '(new)')
  })

  test('a week with no winner still reads', ({ assert }) => {
    const text = weeklyDescription({ ...REPORT, winner: null, archetypes: [] })

    assert.include(text, '**23** tournaments')
    assert.notInclude(text, 'Winner')
  })
})
