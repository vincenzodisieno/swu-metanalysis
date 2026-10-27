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

/**
 * The archetype under test, and the two it plays against. Names only, no card
 * rows: the archetype label falls back to the entry's own leader_name when the
 * import never resolved a printing, which is also the common case in the data.
 */
const DECK = { leader: 'Sabine Wren', base: 'Energy Conversion Lab' }
const NEMESIS = { leader: 'Darth Vader', base: 'Cunning' }
const OTHER = { leader: 'Boba Fett', base: 'Data Vault' }

const CARD = 'Vanquish'

/** What the list that skips the card runs instead: a list without it is still a list. */
const FILLER = 'Takedown'

/**
 * Three entries of one archetype, built so that the card looks average over the
 * field and decisive in one matchup - which is the whole reason the filter
 * exists, and the thing an unfiltered report cannot show.
 *
 *   entry 1  runs the card, beats the nemesis 2-0
 *   entry 2  runs the card, loses to someone else 0-2
 *   entry 3  skips the card, loses to the nemesis 0-2
 *
 * Over everything the card is 2 wins in 4 games - level with the archetype.
 * Against the nemesis alone it is 2 in 2, and the decks without it are 0 in 2.
 */
async function seed() {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 6,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Test',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}`,
    country: 'Italy',
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  let seq = 0
  const entryFor = async (archetype: { leader: string; base: string }) => {
    const player = await Player.create({ name: `Player ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: archetype.leader,
      baseName: archetype.base,
    })
  }

  const withCardBeatsNemesis = await entryFor(DECK)
  const withCardLosesElsewhere = await entryFor(DECK)
  const withoutCard = await entryFor(DECK)
  const nemesisA = await entryFor(NEMESIS)
  const nemesisB = await entryFor(NEMESIS)
  const other = await entryFor(OTHER)

  for (const entry of [withCardBeatsNemesis, withCardLosesElsewhere]) {
    await DeckCard.create({ entryId: entry.id, name: CARD, quantity: 3, zone: 'main' })
  }
  await DeckCard.create({ entryId: withoutCard.id, name: FILLER, quantity: 3, zone: 'main' })

  const match = (
    entry: Entry,
    opponent: Entry,
    winner: 'player' | 'opponent',
    wins: number,
    losses: number
  ) =>
    Match.create({
      roundId: round.id,
      entryId: entry.id,
      opponentEntryId: opponent.id,
      winner,
      wins,
      losses,
      draws: 0,
      original: true,
    })

  await match(withCardBeatsNemesis, nemesisA, 'player', 2, 0)
  await match(withCardLosesElsewhere, other, 'opponent', 0, 2)
  await match(withoutCard, nemesisB, 'opponent', 0, 2)

  return { tournament, round, withoutCard, other }
}

/**
 * Fails naming the card it could not find, rather than a few lines later with a
 * property access on undefined: a fixture that stopped producing the row is a
 * different bug from a rate that came back wrong, and the message should say so.
 */
function cardNamed<T extends { name: string }>(cards: T[], name: string): T {
  const card = cards.find((row) => row.name === name)
  if (!card) throw new Error(`the report holds no card named ${name}`)
  return card
}

/** Null where every deck in scope runs the card, which these fixtures avoid. */
function withoutOf<T>(card: { name: string; without: T | null }): T {
  if (!card.without) throw new Error(`${card.name} has no decks-without group to compare against`)
  return card.without
}

const q = (extra: Record<string, string> = {}) => ({
  leader: DECK.leader,
  base: DECK.base,
  ...extra,
})

test.group('Deck cards by matchup', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/meta/deck-cards').qs(q())

    response.assertStatus(200)
  })

  test('over the whole field the card is level with its archetype', async ({ client, assert }) => {
    await seed()
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get('/api/v1/meta/deck-cards').qs(q()).loginAs(user)

    response.assertStatus(200)
    const report = response.body().data
    assert.isNull(report.opponent)
    assert.equal(report.baseline.games, 6)
    assert.equal(report.baseline.winPercentage, 33.33)

    const card = cardNamed(report.cards, CARD)
    assert.equal(card.decks, 2)
    assert.equal(card.copies[0].games, 4)
    assert.equal(card.copies[0].winPercentage, 50)
  })

  test('restricted to one matchup the card separates from the decks without it', async ({
    client,
    assert,
  }) => {
    await seed()
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client
      .get('/api/v1/meta/deck-cards')
      .qs(q({ oppLeader: NEMESIS.leader, oppBase: NEMESIS.base }))
      .loginAs(user)

    response.assertStatus(200)
    const report = response.body().data
    assert.deepEqual(report.opponent, { leader: NEMESIS.leader, base: NEMESIS.base })

    // The entry that never faced the nemesis is gone from every number, not
    // only from the card's own split - otherwise the card would be read against
    // a baseline built from matches it did not play.
    assert.equal(report.baseline.decks, 2)
    assert.equal(report.baseline.games, 4)
    assert.equal(report.baseline.winPercentage, 50)

    const card = cardNamed(report.cards, CARD)
    assert.equal(card.decks, 1)
    assert.equal(card.copies[0].games, 2)
    assert.equal(card.copies[0].winPercentage, 100)

    const without = withoutOf(card)
    assert.equal(without.games, 2)
    assert.equal(without.winPercentage, 0)
  })

  test('an unplayed matchup reports nothing rather than the whole field', async ({
    client,
    assert,
  }) => {
    await seed()
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client
      .get('/api/v1/meta/deck-cards')
      .qs(q({ oppLeader: 'Jango Fett', oppBase: 'Chopper Base' }))
      .loginAs(user)

    response.assertStatus(200)
    assert.equal(response.body().data.baseline.games, 0)
    assert.lengthOf(response.body().data.cards, 0)
  })

  test('half an opponent is rejected', async ({ client }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client
      .get('/api/v1/meta/deck-cards')
      .qs(q({ oppLeader: NEMESIS.leader }))
      .loginAs(user)

    response.assertStatus(422)
  })
  test('a list melee rejected is not a list that skipped the card', async ({ client, assert }) => {
    const { tournament, round, other } = await seed()
    // The same archetype, named by a list melee marks Not Valid: the import keeps
    // the names and drops the cards, so there is nothing here to count.
    const player = await Player.create({ name: `Player ${tournament.id}-rejected` })
    const rejected = await Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: DECK.leader,
      baseName: DECK.base,
      deckState: 'invalid',
    })
    await Match.create({
      roundId: round.id,
      entryId: rejected.id,
      opponentEntryId: other.id,
      winner: 'opponent',
      wins: 0,
      losses: 2,
      draws: 0,
      original: true,
    })
    const user = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)

    const response = await client.get('/api/v1/meta/deck-cards').qs(q()).loginAs(user)

    const report = response.body().data
    // Three lists were read; the fourth entry is a player, not a list.
    assert.equal(report.baseline.decks, 3)
    assert.equal(report.baseline.games, 6)
    const card = cardNamed(report.cards, CARD)
    assert.equal(card.decks, 2)
    assert.equal(withoutOf(card).decks, 1)
  })
})
