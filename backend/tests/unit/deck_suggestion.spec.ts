import { test } from '@japa/runner'
import { MAIN_SIZE, SIDE_SIZE, suggestDeck } from '#managers/deck_suggestion'
import type { Games } from '#managers/card_matchups'
import type { DeckCardStats, DeckCardsReport } from '#managers/meta_manager'

const LISTS = 40

type Shape = {
  name: string
  /** Copies -> [lists, games, win%] in the main deck. */
  main?: Record<number, [number, number, number]>
  side?: Record<number, [number, number, number]>
}

/** A report whose figures add up the way the real one's do. */
function report(shapes: Shape[], baseline = { games: 1000, winPercentage: 55 }): DeckCardsReport {
  const cards: DeckCardStats[] = shapes.map((shape) => {
    const copies = (['main', 'side'] as const).flatMap((zone) =>
      Object.entries(shape[zone] ?? {}).map(([quantity, [decks, games, winPercentage]]) => ({
        zone,
        quantity: Number(quantity),
        decks,
        matches: Math.round(games / 2.4),
        games,
        winPercentage,
      }))
    )
    const zones = (['main', 'side'] as const)
      .map((zone) => {
        const rows = copies.filter((copy) => copy.zone === zone)
        if (rows.length === 0) return null
        const decks = rows.reduce((sum, row) => sum + row.decks, 0)
        const games = rows.reduce((sum, row) => sum + row.games, 0)
        const wins = rows.reduce((sum, row) => sum + (row.games * row.winPercentage) / 100, 0)
        const withoutGames = baseline.games - games
        const withoutWins = (baseline.games * baseline.winPercentage) / 100 - wins
        return {
          zone,
          decks,
          matches: Math.round(games / 2.4),
          games,
          winPercentage: (wins / games) * 100,
          without:
            decks < LISTS
              ? {
                  decks: LISTS - decks,
                  matches: Math.round(withoutGames / 2.4),
                  games: withoutGames,
                  winPercentage: (withoutWins / withoutGames) * 100,
                }
              : null,
        }
      })
      .filter((zone) => zone !== null)
    return {
      name: shape.name,
      aspects: [],
      decks: Math.max(...zones.map((zone) => zone.decks)),
      copies,
      zones,
      without: null,
      lift: null,
    }
  })

  return {
    leader: 'Test Leader',
    base: 'Test Base',
    aspect: 'Command',
    opponent: null,
    baseline: { decks: LISTS, matches: 400, ...baseline },
    cards,
  }
}

/** Fifteen cards every list runs at three: forty-five slots, five left to choose. */
const STAPLES: Shape[] = Array.from({ length: 15 }, (_, i) => ({
  name: `Staple ${i + 1}`,
  main: { 3: [LISTS, 1000, 55] },
}))

test.group('A list from the archetype', () => {
  test('the staples go in, and the deck is exactly fifty', ({ assert }) => {
    const deck = suggestDeck(
      report([
        ...STAPLES,
        { name: 'Good Flex', main: { 2: [20, 500, 62] } },
        { name: 'Bad Flex', main: { 3: [20, 500, 48] } },
        { name: 'Spare Flex', main: { 3: [10, 250, 55] } },
      ])
    )

    assert.equal(deck.mainCount, MAIN_SIZE)
    assert.equal(
      deck.main.reduce((sum, card) => sum + card.quantity, 0),
      MAIN_SIZE
    )
    for (let i = 1; i <= 15; i++) {
      assert.include(
        deck.main.filter((card) => card.reason === 'pillar').map((card) => card.name),
        `Staple ${i}`
      )
    }
    // The five free slots go to the card that beat the lists without it first.
    assert.equal(deck.main.find((card) => card.reason !== 'pillar')?.name, 'Good Flex')
    assert.isTrue(deck.main.every((card) => card.quantity <= 3))
  })

  test('one lucky list does not outrank a card that did well over many', ({ assert }) => {
    const deck = suggestDeck(
      report([
        ...STAPLES,
        { name: 'Proven', main: { 2: [18, 450, 60] } },
        { name: 'Lucky', main: { 3: [2, 24, 90] } },
        { name: 'Ordinary', main: { 3: [20, 500, 55] } },
      ])
    )

    const order = deck.main.filter((card) => card.reason !== 'pillar').map((card) => card.name)
    assert.isBelow(
      order.indexOf('Proven'),
      order.indexOf('Lucky') === -1 ? 99 : order.indexOf('Lucky')
    )
  })

  test('a card played a hundred times at 55% beats one played a handful at 60%', ({ assert }) => {
    const deck = suggestDeck(
      report([
        // Forty-eight slots taken, so only one of the two can come in.
        ...STAPLES,
        { name: 'Staple 16', main: { 3: [LISTS, 1000, 55] } },
        { name: 'Widely Played', main: { 2: [30, 250, 56] } },
        { name: 'Handful', main: { 2: [2, 6, 62] } },
      ])
    )
    const picked = deck.main.filter((card) => card.reason !== 'pillar').map((card) => card.name)
    assert.deepEqual(picked, ['Widely Played'])
  })

  test('between two equal cards comes in the one that beats what is played', ({ assert }) => {
    // Forty-eight slots taken, so only one of the two can come in.
    const lists = report([
      ...STAPLES,
      { name: 'Staple 16', main: { 3: [LISTS, 1000, 55] } },
      { name: 'Everyday Card', main: { 2: [20, 500, 57] } },
      { name: 'Answer', main: { 2: [20, 500, 57] } },
    ])
    const topDeck = { key: 'Top Deck', relevance: 9, won: 80, lost: 120 }
    const chosen = (withCard: Map<string, Map<string, Games>>) =>
      suggestDeck(lists, MAIN_SIZE, { opponents: [topDeck], withCard })
        .main.filter((card) => card.reason !== 'pillar')
        .map((card) => card.name)

    const strong = new Map([[topDeck.key, { won: 55, lost: 45 }]])
    const weak = new Map([[topDeck.key, { won: 25, lost: 75 }]])
    const answers = (card: string, other: string) =>
      new Map([
        [`main:${card}`, strong],
        [`main:${other}`, weak],
      ])
    assert.deepEqual(chosen(answers('Answer', 'Everyday Card')), ['Answer'])
    assert.deepEqual(chosen(answers('Everyday Card', 'Answer')), ['Everyday Card'])
  })

  test('a card one list tried is left out of the main deck', ({ assert }) => {
    const deck = suggestDeck(
      report([
        ...STAPLES,
        { name: 'Solo', main: { 3: [1, 12, 100] } },
        { name: 'Field', main: { 3: [30, 750, 55] } },
      ])
    )
    assert.notInclude(
      deck.main.map((card) => card.name),
      'Solo'
    )
  })

  test('the sideboard fills by how widely it is kept, three copies a name at most', ({
    assert,
  }) => {
    const deck = suggestDeck(
      report([
        ...STAPLES,
        { name: 'Flex', main: { 3: [30, 750, 55] } },
        { name: 'Staple 1', side: { 1: [30, 700, 55] } },
        { name: 'Answer', side: { 2: [35, 800, 56] } },
        { name: 'Tech', side: { 3: [25, 600, 54] } },
        { name: 'Rare Tech', side: { 3: [10, 250, 54] } },
        { name: 'Odd Tech', side: { 2: [5, 120, 54] } },
      ])
    )

    assert.isAtMost(deck.sideCount, SIDE_SIZE)
    assert.equal(deck.side[0].name, 'Answer')
    // Already three in the main deck, so there is no room for a fourth in the side.
    assert.notInclude(
      deck.side.map((card) => card.name),
      'Staple 1'
    )
  })

  test('a side card kept out of habit loses its slot to one that does something', ({ assert }) => {
    const deck = suggestDeck(
      report([
        ...STAPLES,
        { name: 'Flex', main: { 3: [30, 750, 55] } },
        // Nine of the ten taken by what nearly every list keeps.
        { name: 'Side Staple A', side: { 3: [36, 900, 55] } },
        { name: 'Side Staple B', side: { 3: [36, 900, 55] } },
        { name: 'Side Staple C', side: { 3: [36, 900, 55] } },
        // Kept by more lists, and they win exactly as often as the rest.
        { name: 'Habit', side: { 1: [16, 400, 55] } },
        // Kept by fewer, and those lists clearly win more.
        { name: 'Answer', side: { 1: [12, 300, 63] } },
      ])
    )

    const names = deck.side.map((card) => card.name)
    assert.include(names, 'Answer')
    assert.notInclude(names, 'Habit')
  })

  test('a base that moves the deck size moves the suggestion with it', ({ assert }) => {
    const shapes: Shape[] = [
      ...STAPLES,
      { name: 'Flex A', main: { 3: [30, 750, 57] } },
      { name: 'Flex B', main: { 3: [30, 750, 56] } },
      { name: 'Flex C', main: { 3: [30, 750, 55] } },
      { name: 'Flex D', main: { 3: [30, 750, 54] } },
      { name: 'Flex E', main: { 2: [30, 750, 53] } },
    ]

    for (const size of [45, 60]) {
      const deck = suggestDeck(report(shapes), size)
      assert.equal(deck.mainCount, size)
      assert.equal(
        deck.main.reduce((sum, card) => sum + card.quantity, 0),
        size
      )
    }
  })

  test('an archetype with no readable lists suggests nothing', ({ assert }) => {
    const empty = report([])
    empty.baseline.decks = 0
    assert.deepEqual(suggestDeck(empty), { main: [], side: [], mainCount: 0, sideCount: 0 })
  })
})
