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

const COUNTRY = 'Filterland'
let seq = 0

async function printing(name: string, set: string) {
  seq += 1
  return Card.create({
    cardUid: `filter-${Date.now()}-${seq}`,
    set,
    number: String(seq),
    name,
    subtitle: null,
    key: cardKey(name),
    nameKey: cardKey(name),
    type: 'Event',
    aspects: [],
    arenas: [],
    traits: [],
    keywords: [],
    text: null,
    cost: 2,
    isUnique: false,
    rarity: 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    setName: 'Filter Test Set',
    variantType: 'Standard',
  })
}

/**
 * Three lists. Two run the tech card - one of them under a reprint - and went
 * 2-0 between them; the third runs something else and lost both its matches.
 */
async function seed() {
  const tech = await printing('Filter Tech', 'TSA')
  const reprint = await printing('Filter Tech', 'TSB')
  const other = await printing('Filter Other', 'TSA')

  const tournament = await Tournament.create({
    type: 'Store Showdown',
    players: 3,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Filter',
    structure: '2 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}`,
    country: COUNTRY,
    format: 'Premier',
    finished: true,
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  const list = async (card: Card) => {
    const player = await Player.create({ name: `Filter ${seq++}` })
    const entry = await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: 'Han Solo',
      baseName: 'Vigilance',
    })
    await DeckCard.create({
      entryId: entry.id,
      cardId: card.id,
      name: card.name,
      quantity: 3,
      zone: 'main',
    })
    return entry
  }
  const a = await list(tech)
  const b = await list(reprint)
  const c = await list(other)

  const beat = async (winner: Entry, loser: Entry) => {
    for (const [entry, opponent, won] of [
      [winner, loser, true],
      [loser, winner, false],
    ] as const) {
      await Match.create({
        roundId: round.id,
        entryId: entry.id,
        opponentEntryId: opponent.id,
        winner: won ? 'player' : 'opponent',
        wins: won ? 2 : 0,
        losses: won ? 0 : 2,
        draws: 0,
        original: won,
      })
    }
  }
  await beat(a, c)
  await beat(b, c)
  return { tech }
}

const q = (extra: { field: string; value: number }[] = []) =>
  JSON.stringify({
    filters: [
      { field: 'country', operator: 'eq', value: COUNTRY },
      ...extra.map((filter) => ({ ...filter, operator: 'eq' })),
    ],
    sort: [],
  })

test.group('Decklists filtered by a card', () => {
  test('with the card finds every printing of it, and their record', async ({ client, assert }) => {
    const { tech } = await seed()

    const list = await client
      .get('/api/v1/entries')
      .qs({ q: q([{ field: 'withCard', value: tech.id }]) })
    list.assertStatus(200)
    assert.lengthOf(list.body().data, 2)

    const summary = await client
      .get('/api/v1/entries/summary')
      .qs({ q: q([{ field: 'withCard', value: tech.id }]) })
    summary.assertStatus(200)
    assert.deepInclude(summary.body().data, {
      entries: 2,
      matches: 2,
      wins: 2,
      losses: 0,
      draws: 0,
    })
    assert.equal(summary.body().data.winPercentage, 100)
  })

  test('without the card leaves the others', async ({ client, assert }) => {
    const { tech } = await seed()

    const summary = await client
      .get('/api/v1/entries/summary')
      .qs({ q: q([{ field: 'withoutCard', value: tech.id }]) })
    assert.deepInclude(summary.body().data, { entries: 1, matches: 2, wins: 0, losses: 2 })
  })
})
