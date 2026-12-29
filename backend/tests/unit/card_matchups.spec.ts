import { test } from '@japa/runner'
import { shiftTowardField, type CardMatchups, type Games } from '#managers/card_matchups'

const NO_EDGE = 0

type Met = { relevance: number; having: Games; lacking: Games }

/** One main-deck card, and how the lists with and without it did against each opponent. */
function matchups(met: Met[]): CardMatchups {
  const having = new Map(met.map((opponent, i) => [`Deck ${i}`, opponent.having]))
  return {
    opponents: met.map(({ relevance, having: played, lacking }, i) => ({
      key: `Deck ${i}`,
      relevance,
      won: played.won + lacking.won,
      lost: played.lost + lacking.lost,
    })),
    withCard: new Map([['main:Card', having]]),
  }
}

const shiftOf = (met: Met[], edge = NO_EDGE) =>
  shiftTowardField('Card', 'main', edge, matchups(met))

test.group('A card against the decks of the field', () => {
  const better = { having: { won: 120, lost: 80 }, lacking: { won: 100, lost: 100 } }
  const worse = { having: { won: 100, lost: 100 }, lacking: { won: 120, lost: 80 } }

  test('doing better against a relevant deck raises it, doing worse lowers it', ({ assert }) => {
    assert.isAbove(shiftOf([{ relevance: 8, ...better }]), 0)
    assert.isBelow(shiftOf([{ relevance: 8, ...worse }]), 0)
  })

  test('the same difference counts more against a deck met more often', ({ assert }) => {
    const common = shiftOf([{ relevance: 8, ...better }])
    const rare = shiftOf([{ relevance: 2, ...better }])
    assert.closeTo(common, rare * 4, 1e-9)
  })

  test('it counts more still where the archetype loses', ({ assert }) => {
    // Twenty points between with and without, once in a matchup won and once in one lost.
    const winning = { having: { won: 140, lost: 60 }, lacking: { won: 100, lost: 100 } }
    const losing = { having: { won: 100, lost: 100 }, lacking: { won: 60, lost: 140 } }
    const whereItWins = shiftOf([{ relevance: 5, ...winning }])
    const whereItLoses = shiftOf([{ relevance: 5, ...losing }])

    // The matchup lost is at forty per cent: one and a half times.
    assert.closeTo(whereItLoses, whereItWins * 1.5, 1e-9)
  })

  test('a handful of games hardly moves it, however well they went', ({ assert }) => {
    const lucky = { having: { won: 6, lost: 0 }, lacking: { won: 0, lost: 6 } }
    const proven = { having: { won: 600, lost: 400 }, lacking: { won: 500, lost: 500 } }
    const fromLuck = shiftOf([{ relevance: 8, ...lucky }])

    assert.isBelow(fromLuck, 0.002)
    assert.isBelow(fromLuck, shiftOf([{ relevance: 8, ...proven }]))
  })

  test('a card as good as it always is stays where it was', ({ assert }) => {
    const edge = 120 / 200 - 100 / 200
    assert.closeTo(shiftOf([{ relevance: 8, ...better }], edge), 0, 1e-9)
  })

  test('nothing to compare moves nothing', ({ assert }) => {
    const everybodyRunsIt = { having: { won: 60, lost: 40 }, lacking: { won: 0, lost: 0 } }
    assert.equal(shiftOf([{ relevance: 8, ...everybodyRunsIt }]), 0)
    assert.equal(shiftTowardField('Unknown', 'main', 0, matchups([])), 0)
    // Kept in the sideboard is another choice, with its own games.
    assert.equal(shiftTowardField('Card', 'side', 0, matchups([{ relevance: 8, ...better }])), 0)
  })
})
