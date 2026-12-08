import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'

const COUNTRY = 'Fieldland'
const HOME = 'Homefieldland'

const A = { leader: 'Han Solo', base: 'Vigilance' }
const B = { leader: 'Boba Fett', base: 'Data Vault' }
const C = { leader: 'Jyn Erso', base: 'Echo Base' }

/**
 * Rock, paper, scissors: A always beats B, B always beats C, C always beats
 * A, four times each. Every deck is 4-4, so nothing separates them until the
 * field is weighted - which is the whole of what the page adds.
 */
async function seed() {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 6,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Field',
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}`,
    country: COUNTRY,
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  let seq = 0
  const entryFor = async (archetype: { leader: string; base: string }) => {
    const player = await Player.create({ name: `Field ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: archetype.leader,
      baseName: archetype.base,
    })
  }

  const a = [await entryFor(A), await entryFor(A)]
  const b = [await entryFor(B), await entryFor(B)]
  const c = [await entryFor(C), await entryFor(C)]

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

  for (const [winners, losers] of [
    [a, b],
    [b, c],
    [c, a],
  ]) {
    for (const winner of winners) for (const loser of losers) await beat(winner, loser)
  }
}

const scope = JSON.stringify({
  filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
  sort: [],
})

/** At home only B is played: two entries and the mirror between them. */
async function seedHome() {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 2,
    set: 'ASH',
    date: DateTime.fromISO('2026-06-08'),
    location: 'Home',
    structure: '1 Round Swiss',
    meleeLink: `https://melee.gg/Tournament/View/home-${Date.now()}`,
    country: HOME,
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })
  const seats: Entry[] = []
  for (let seat = 0; seat < 2; seat++) {
    const player = await Player.create({ name: `Home ${tournament.id}-${seat}` })
    seats.push(
      await Entry.create({
        tournamentId: tournament.id,
        playerId: player.id,
        leaderName: B.leader,
        baseName: B.base,
      })
    )
  }
  const [winner, loser] = seats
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

const world = JSON.stringify({
  filters: [{ field: 'country', operator: 'in', value: [COUNTRY, HOME] }],
  sort: [],
})

const only = (deck: { leader: string; base: string }) =>
  JSON.stringify({ decks: [{ ...deck, weight: 100 }], rest: false })

type Candidate = {
  leader: string
  base: string
  winPercentage: number
  expectedPercentage: number
  delta: number
}

const candidateOf = (rows: Candidate[], deck: { leader: string }) => {
  const row = rows.find((candidate) => candidate.leader === deck.leader)
  if (!row) throw new Error(`no candidate ${deck.leader}`)
  return row
}

test.group('Preparing for a field', () => {
  test('with the scope its own field, the expected rate is the meta win rate', async ({
    client,
    assert,
  }) => {
    await seed()

    const field = await client.get('/api/v1/meta/field').qs({ q: scope })
    const scores = await client.get('/api/v1/meta/deck-scores').qs({ q: scope })
    field.assertStatus(200)

    const candidates = field.body().data.candidates as Candidate[]
    for (const deck of scores.body().data as { leader: string; metaWinPercentage: number }[]) {
      assert.closeTo(candidateOf(candidates, deck).expectedPercentage, deck.metaWinPercentage, 0.05)
    }
  })

  test('a field of the deck it beats lifts it, and of the deck it loses to sinks it', async ({
    client,
    assert,
  }) => {
    await seed()

    const easy = await client.get('/api/v1/meta/field').qs({ q: scope, field: only(B) })
    const hard = await client.get('/api/v1/meta/field').qs({ q: scope, field: only(C) })

    const up = candidateOf(easy.body().data.candidates, A)
    const down = candidateOf(hard.body().data.candidates, A)
    assert.isAbove(up.expectedPercentage, up.winPercentage)
    assert.isAbove(up.delta, 0)
    assert.isBelow(down.expectedPercentage, down.winPercentage)
    // And the deck it beats leads a field made of its victim.
    assert.equal(easy.body().data.candidates[0].leader, A.leader)
  })

  test('a deck against the field adds up: its rate plus every effect', async ({
    client,
    assert,
  }) => {
    await seed()

    const field = JSON.stringify({
      decks: [
        { ...B, weight: 60 },
        { ...C, weight: 30 },
      ],
      rest: true,
    })
    const response = await client.get('/api/v1/meta/field-deck').qs({ q: scope, field, ...A })
    response.assertStatus(200)

    const report = response.body().data
    if (!report) throw new Error('the deck has no report in this scope')
    const effects =
      report.matchups.reduce((total: number, row: { effect: number }) => total + row.effect, 0) +
      report.rest.effect
    assert.closeTo(report.deck.winPercentage + effects, report.deck.expectedPercentage, 0.05)
    assert.deepEqual(
      report.matchups.map((row: { leader: string }) => row.leader),
      [B.leader, C.leader]
    )
    assert.isAbove(report.matchups[0].effect, 0)
    assert.isBelow(report.matchups[1].effect, 0)
  })

  test('a field read from one country is weighed on matchups from everywhere', async ({
    client,
    assert,
  }) => {
    await seed()
    await seedHome()

    const plain = await client.get('/api/v1/meta/field').qs({ q: world })
    const home = await client.get('/api/v1/meta/field').qs({ q: world, fieldCountry: HOME })
    home.assertStatus(200)

    const report = home.body().data
    assert.deepEqual(report.source, { country: HOME, decks: 1, entries: 2 })
    assert.deepEqual(
      report.field.map((deck: { leader: string; weight: number }) => [deck.leader, deck.weight]),
      [[B.leader, 100]]
    )
    assert.equal(report.rest.weight, 0)

    // The deck that beats the only one played at home is the one to bring.
    assert.equal(report.candidates[0].leader, A.leader)
    // A deck nobody brings at home is still a candidate, rated on its matches abroad.
    const abroad = candidateOf(report.candidates, C)
    assert.equal(abroad.winPercentage, candidateOf(plain.body().data.candidates, C).winPercentage)
    assert.isBelow(abroad.expectedPercentage, abroad.winPercentage)

    const deck = await client
      .get('/api/v1/meta/field-deck')
      .qs({ q: world, fieldCountry: HOME, ...C })
    deck.assertStatus(200)
    const matchups = deck.body().data?.matchups
    if (!matchups) throw new Error('the deck has no report in this scope')
    assert.deepEqual(
      matchups.map((row: { leader: string }) => row.leader),
      [B.leader]
    )
    assert.isBelow(matchups[0].effect, 0)
  })

  test('a country with no event in the scope leaves an empty field', async ({ client, assert }) => {
    await seed()

    const response = await client
      .get('/api/v1/meta/field')
      .qs({ q: scope, fieldCountry: 'Nowhereland' })
    response.assertStatus(200)

    const report = response.body().data
    assert.deepEqual(report.source, { country: 'Nowhereland', decks: 0, entries: 0 })
    assert.lengthOf(report.field, 0)
    for (const candidate of report.candidates as Candidate[]) {
      assert.equal(candidate.expectedPercentage, candidate.winPercentage)
    }
  })

  test('a field that is not one answers 422', async ({ client }) => {
    const broken = await client.get('/api/v1/meta/field').qs({ q: scope, field: '{not json' })
    broken.assertStatus(422)

    const negative = await client
      .get('/api/v1/meta/field')
      .qs({ q: scope, field: JSON.stringify({ decks: [{ ...A, weight: -5 }], rest: true }) })
    negative.assertStatus(422)
  })
})
