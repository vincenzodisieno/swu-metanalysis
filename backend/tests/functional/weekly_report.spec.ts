import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'
import DeckCard from '#models/deck_card'

const COUNTRY = 'Weeklyland'
const DECK = { leader: 'Hera Syndulla', base: 'Chopper Base' }
const RIVAL = { leader: 'Iden Versio', base: 'Command' }

let seq = 0

async function event(date: string, players: number) {
  return Tournament.create({
    type: 'Planetary Qualifier',
    players,
    set: 'ASH',
    date: DateTime.fromISO(date),
    location: `Week ${seq++}`,
    structure: '5 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${910000 + seq}`,
    country: COUNTRY,
    format: 'Premier',
  })
}

async function entryFor(
  tournament: Tournament,
  deck: { leader: string; base: string },
  rank: number
) {
  const player = await Player.create({ name: `W ${tournament.id}-${seq++}` })
  return Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    leaderName: deck.leader,
    baseName: deck.base,
    rank,
  })
}

/**
 * Two weekends, so everything the report is about has something to compare
 * against: the earlier one is the history, the later one is the week reported.
 */
async function seed() {
  // The weekend of Saturday 2026-08-15, inside the week starting Monday 08-10.
  const past = await event('2026-08-15', 20)
  const pastRound = await Round.create({ tournamentId: past.id, name: 'Round 1' })
  for (let i = 0; i < 3; i++) {
    const mine = await entryFor(past, DECK, i + 1)
    const theirs = await entryFor(past, RIVAL, i + 4)
    await DeckCard.create({ entryId: mine.id, name: 'Old Staple', quantity: 3, zone: 'main' })
    // Four matches apiece so the history clears the shift floor, all losses for
    // DECK: the week below then flips the matchup.
    for (let m = 0; m < 4; m++) {
      await Match.create({
        roundId: pastRound.id,
        entryId: mine.id,
        opponentEntryId: theirs.id,
        winner: 'opponent',
        wins: 0,
        losses: 2,
        draws: 0,
        original: true,
      })
    }
  }

  // The weekend of Saturday 2026-08-22, week starting Monday 08-17.
  const now = await event('2026-08-22', 40)
  const round = await Round.create({ tournamentId: now.id, name: 'Round 1' })
  const winner = await entryFor(now, DECK, 1)
  await DeckCard.create({ entryId: winner.id, name: 'Old Staple', quantity: 3, zone: 'main' })
  await DeckCard.create({ entryId: winner.id, name: 'Brand New Card', quantity: 2, zone: 'main' })

  for (let i = 0; i < 3; i++) {
    const mine = i === 0 ? winner : await entryFor(now, DECK, i + 1)
    const theirs = await entryFor(now, RIVAL, i + 4)
    for (let m = 0; m < 2; m++) {
      await Match.create({
        roundId: round.id,
        entryId: mine.id,
        opponentEntryId: theirs.id,
        winner: 'player',
        wins: 2,
        losses: 0,
        draws: 0,
        original: true,
      })
    }
  }
}

const q = (extra: Record<string, string> = {}) => ({
  q: JSON.stringify({
    filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
    sort: [],
  }),
  ...extra,
})

test.group('Weekly report', () => {
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/weeks')

    response.assertStatus(200)
  })

  test('lists the weeks that have tournaments, newest first', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/weeks').qs(q())
    response.assertStatus(200)

    const weeks = response.body().data
    assert.deepEqual(
      weeks.map((entry: { week: string }) => entry.week),
      ['2026-08-17', '2026-08-10']
    )
    // Named after their Saturday, which is what a reader calls the weekend.
    assert.equal(weeks[0].weekend, '2026-08-22')
  })

  test('a week is read against the week before it', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/weeks/report').qs(q({ week: '2026-08-22' }))
    response.assertStatus(200)

    const report = response.body().data
    // Any day of the week names the week.
    assert.equal(report.week.start, '2026-08-17')
    assert.equal(report.week.end, '2026-08-23')
    assert.equal(report.week.previous, '2026-08-10')

    assert.equal(report.totals.tournaments, 1)
    assert.equal(report.previousTotals.tournaments, 1)

    /*
     * The archetypes actually played, not the number of rows the summary shows.
     * One here: the rival's entries carry no match rows of their own, and a deck
     * that played nothing has no win rate to rank. What matters is that the
     * figure counts the field rather than the list, which was capped and so read
     * the same on every week.
     */
    assert.equal(report.totals.archetypes, 1)
    assert.isAtLeast(report.totals.archetypes, report.archetypes.length)

    const deck = report.archetypes.find((row: { leader: string }) => row.leader === DECK.leader)
    if (!deck) throw new Error('the week holds no row for the deck under test')
    assert.isFalse(deck.isNew, 'the deck was played the week before')
    assert.isNotNull(deck.metaDelta)

    const winner = report.winners[0]
    assert.equal(winner.leader, DECK.leader)
    assert.equal(winner.players, 40)
  })

  test('a card nobody had registered before is new; one that was is not', async ({
    client,
    assert,
  }) => {
    await seed()

    const response = await client.get('/api/v1/weeks/report').qs(q({ week: '2026-08-22' }))
    const names = response.body().data.newCards.map((card: { name: string }) => card.name)

    assert.include(names, 'Brand New Card')
    assert.notInclude(names, 'Old Staple')
  })

  test('a matchup that flipped is reported against its own history', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/weeks/report').qs(q({ week: '2026-08-22' }))
    const shifts = response.body().data.matchupShifts

    const flipped = shifts.find(
      (row: { leader: string; oppLeader: string }) =>
        row.leader === DECK.leader && row.oppLeader === RIVAL.leader
    )
    if (!flipped) throw new Error('the matchup went from all losses to all wins and is not here')
    assert.equal(flipped.winPercentage, 100)
    assert.equal(flipped.beforeWinPercentage, 0)
    assert.equal(flipped.delta, 100)
  })

  test('one row per pair, and never a mirror', async ({ client, assert }) => {
    await seed()

    /*
     * The importer stores every match from both sides, and a mirror is a pair
     * with itself. Both were being reported: the same shift twice, once each
     * way round, and a deck against itself - which is 50% by construction and
     * cannot have moved.
     */
    const now = await event('2026-08-22', 30)
    const round = await Round.create({ tournamentId: now.id, name: 'Round 2' })

    const a = await entryFor(now, DECK, 10)
    const b = await entryFor(now, RIVAL, 11)
    const mirror = await entryFor(now, DECK, 12)

    const both = async (left: Entry, right: Entry, winner: 'player' | 'opponent') => {
      await Match.create({
        roundId: round.id,
        entryId: left.id,
        opponentEntryId: right.id,
        winner,
        wins: winner === 'player' ? 2 : 0,
        losses: winner === 'player' ? 0 : 2,
        draws: 0,
        original: true,
      })
      await Match.create({
        roundId: round.id,
        entryId: right.id,
        opponentEntryId: left.id,
        winner: winner === 'player' ? 'opponent' : 'player',
        wins: winner === 'player' ? 0 : 2,
        losses: winner === 'player' ? 2 : 0,
        draws: 0,
        original: false,
      })
    }

    for (let i = 0; i < 5; i++) {
      await both(a, b, 'player')
      await both(a, mirror, 'player')
    }

    const response = await client.get('/api/v1/weeks/report').qs(q({ week: '2026-08-22' }))
    response.assertStatus(200)

    const shifts = response.body().data.matchupShifts as {
      leader: string
      base: string
      oppLeader: string
      oppBase: string
    }[]

    assert.isEmpty(
      shifts.filter((row) => row.leader === row.oppLeader && row.base === row.oppBase),
      'a deck against itself is 50% by construction and is not a shift'
    )

    const pairs = shifts.map((row) =>
      [`${row.leader}|${row.base}`, `${row.oppLeader}|${row.oppBase}`].sort().join(' vs ')
    )
    assert.deepEqual([...new Set(pairs)], pairs, 'each matchup is reported once, not once per side')
  })

  test('without a week it answers the newest one on record', async ({ client, assert }) => {
    await seed()

    const response = await client.get('/api/v1/weeks/report').qs(q())

    response.assertStatus(200)
    assert.equal(response.body().data.week.start, '2026-08-17')
    assert.isNull(response.body().data.week.next)
  })
})
