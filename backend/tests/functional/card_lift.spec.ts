import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'
import Card from '#models/card'
import DeckCard from '#models/deck_card'
import { cardKey } from '#constants/cards'

const COUNTRY = 'Liftland'
let seq = 0

async function leaderCard() {
  seq += 1
  const name = `Lift Leader ${Date.now()}`
  return Card.create({
    cardUid: `lift-${Date.now()}-${seq}`,
    set: 'TSL',
    number: String(seq),
    name,
    subtitle: 'Of Tests',
    key: cardKey(name, 'Of Tests'),
    nameKey: cardKey(name),
    type: 'Leader',
    aspects: ['Cunning', 'Villainy'],
    arenas: [],
    traits: [],
    keywords: [],
    text: null,
    cost: null,
    isUnique: true,
    rarity: 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    setName: 'Lift Test Set',
    variantType: 'Standard',
  })
}

/**
 * One leader, two bases, two lists each. Both archetypes run Shared; only the
 * first runs Signature. Across the leader's colours Signature is in half the
 * lists, and in all of the first archetype's: a lift of two.
 */
async function seed() {
  const leader = await leaderCard()
  const tournament = await Tournament.create({
    type: 'Store Showdown',
    players: 4,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Lift',
    structure: '2 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}`,
    country: COUNTRY,
    format: 'Premier',
    finished: true,
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  const list = async (base: string, cards: string[]) => {
    const player = await Player.create({ name: `Lift ${seq++}` })
    const entry = await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: `${leader.name}, Of Tests`,
      leaderCardId: leader.id,
      baseName: base,
      deckState: 'complete',
    })
    for (const name of cards) {
      await DeckCard.create({ entryId: entry.id, name, quantity: 3, zone: 'main' })
    }
    return entry
  }

  const a1 = await list('Alpha Base', ['Signature', 'Shared'])
  const a2 = await list('Alpha Base', ['Signature', 'Shared'])
  const b1 = await list('Beta Base', ['Shared'])
  const b2 = await list('Beta Base', ['Shared'])

  for (const [entry, opponent] of [
    [a1, b1],
    [a2, b2],
  ]) {
    for (const [self, other, won] of [
      [entry, opponent, true],
      [opponent, entry, false],
    ] as const) {
      await Match.create({
        roundId: round.id,
        entryId: self.id,
        opponentEntryId: other.id,
        winner: won ? 'player' : 'opponent',
        wins: won ? 2 : 0,
        losses: won ? 0 : 2,
        draws: 0,
        original: won,
      })
    }
  }
  return { leader }
}

test.group('Card lift', () => {
  test('a card only this archetype plays in its colours lifts; a shared one does not', async ({
    client,
    assert,
  }) => {
    const { leader } = await seed()
    const q = JSON.stringify({
      filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
      sort: [],
    })

    const response = await client
      .get('/api/v1/meta/deck-cards')
      .qs({ q, leader: `${leader.name}, Of Tests`, base: 'Alpha Base' })
    response.assertStatus(200)

    const cards = response.body().data.cards as { name: string; lift: number | null }[]
    assert.equal(cards.find((card) => card.name === 'Signature')?.lift, 2)
    assert.equal(cards.find((card) => card.name === 'Shared')?.lift, 1)
  })
})
