import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { createUserWithPermission } from './helpers.js'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'
import DeckCard from '#models/deck_card'
import { PERMISSION_SLUGS } from '#constants/permissions'
import type { CardZoneStats, DeckCardStats } from '#managers/meta_manager'

const DECK = { leader: 'Jyn Erso', base: 'Echo Base' }
const OPPONENT = { leader: 'Grand Moff Tarkin', base: 'Command' }

const CARD = 'Vanquish'

/**
 * The case the card-level comparison cannot answer.
 *
 *   entry 1  runs the card in the main deck only, wins 2-0
 *   entry 2  runs it in the main deck and in the sideboard, loses 0-2
 *   entry 3  does not run it anywhere, wins 2-0
 *
 * Read over the card, the group that skipped it is one list and looks like a
 * staple nobody cuts. Read over the sideboard, the comparison is one list with
 * it in the side against two without it there - which is the question a
 * sideboard table asks.
 */
async function seed() {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 6,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-02'),
    location: 'Test',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}-zones`,
    country: 'Italy',
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  let seq = 0
  const entryFor = async (archetype: { leader: string; base: string }) => {
    const player = await Player.create({ name: `Zone ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: archetype.leader,
      baseName: archetype.base,
    })
  }

  const mainOnly = await entryFor(DECK)
  const mainAndSide = await entryFor(DECK)
  const neither = await entryFor(DECK)
  const opponents = [await entryFor(OPPONENT), await entryFor(OPPONENT), await entryFor(OPPONENT)]

  await DeckCard.create({ entryId: mainOnly.id, name: CARD, quantity: 3, zone: 'main' })
  await DeckCard.create({ entryId: mainAndSide.id, name: CARD, quantity: 3, zone: 'main' })
  await DeckCard.create({ entryId: mainAndSide.id, name: CARD, quantity: 1, zone: 'side' })
  // A list without the card still runs something; an empty one is not a list.
  await DeckCard.create({ entryId: neither.id, name: 'Takedown', quantity: 3, zone: 'main' })

  const match = (entry: Entry, opponent: Entry, winner: 'player' | 'opponent') =>
    Match.create({
      roundId: round.id,
      entryId: entry.id,
      opponentEntryId: opponent.id,
      winner,
      wins: winner === 'player' ? 2 : 0,
      losses: winner === 'player' ? 0 : 2,
      draws: 0,
      original: true,
    })

  await match(mainOnly, opponents[0], 'player')
  await match(mainAndSide, opponents[1], 'opponent')
  await match(neither, opponents[2], 'player')
}

const q = { leader: DECK.leader, base: DECK.base }

/** Fails naming the zone it could not find, rather than on a property access. */
function zoneOf(card: DeckCardStats, zone: 'main' | 'side'): CardZoneStats {
  const split = card.zones.find((candidate) => candidate.zone === zone)
  if (!split) throw new Error(`${card.name} has no ${zone} split`)
  return split
}

test.group('Deck cards by zone', () => {
  test('the sideboard comparison counts the lists without it in the sideboard', async ({
    client,
    assert,
  }) => {
    await seed()
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get('/api/v1/meta/deck-cards').qs(q).loginAs(user)
    response.assertStatus(200)

    const cards = response.body().data.cards as DeckCardStats[]
    const card = cards.find((row) => row.name === CARD)
    if (!card) throw new Error(`the report holds no card named ${CARD}`)

    // Every list but one runs it somewhere, so the card-level group is tiny.
    assert.equal(card.without?.decks, 1)

    const side = zoneOf(card, 'side')
    assert.equal(side.decks, 1)
    assert.equal(side.winPercentage, 0)
    assert.equal(side.without?.decks, 2)
    assert.equal(side.without?.winPercentage, 100)

    const main = zoneOf(card, 'main')
    assert.equal(main.decks, 2)
    assert.equal(main.without?.decks, 1)
    assert.equal(main.without?.winPercentage, 100)
  })
})
