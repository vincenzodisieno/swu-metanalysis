import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import Round from '#models/round'
import Player from '#models/player'
import Entry from '#models/entry'
import Match from '#models/match'

const COUNTRY = 'Practiceland'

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

const csv = (rows: string[]) =>
  ['OpponentLeader,OpponentBase,Wins,Losses,WinPercentage', ...rows].join('\n')

type Opponent = {
  leader: string
  weight: number
  averagePercentage: number | null
  edge: number | null
  behind: boolean
  tournament: { matches: number; wins: number } | null
}

test.group('Practice games read against the field', () => {
  test('games are measured against an average deck, the field says what is missing', async ({
    client,
    assert,
  }) => {
    await seed()

    // Every deck of the scope is 4-4, so an average deck wins half its games
    // against any of them; Nobody is a deck the scope never saw.
    const response = await client.post('/api/v1/meta/practice').json({
      q: scope,
      ...A,
      csv: csv([
        `"${B.leader}","${B.base}",3,0,100`,
        `"${C.leader}","${C.base}",0,2,0`,
        '"Nobody | Anywhere","30hp-command-base",1,1,50',
      ]),
    })
    response.assertStatus(200)
    const report = response.body().data
    const rated = report.rated
    if (!rated || !report.deck) throw new Error('the games against known decks were not rated')

    assert.equal(report.games, 7)
    assert.equal(report.unratedGames, 2)
    assert.equal(rated.games, 5)
    assert.equal(rated.winPercentage, 60)
    assert.equal(rated.averagePercentage, 50)
    assert.equal(rated.margin, 10)
    assert.isBelow(rated.marginInterval[0], 10)
    assert.isAbove(rated.marginInterval[1], 10)

    // A is a third of the field: 7 games ask for two or three of it, and none were played.
    assert.closeTo(report.coverage, 66.67, 0.01)
    assert.deepEqual(
      report.practice.map((gap: { leader: string; games: number }) => [gap.leader, gap.games]),
      [[A.leader, 0]]
    )

    const byLeader = new Map<string, Opponent>(
      report.opponents.map((row: Opponent) => [row.leader, row])
    )
    const b = byLeader.get(B.leader)!
    assert.equal(b.averagePercentage, 50)
    assert.equal(b.edge, 1.5)
    assert.isFalse(b.behind)
    assert.deepEqual([b.tournament?.matches, b.tournament?.wins], [4, 4])

    // Two games lost where an average deck takes one: a whole game short.
    const c = byLeader.get(C.leader)!
    assert.equal(c.edge, -1)
    assert.isTrue(c.behind)

    const nobody = byLeader.get('Nobody, Anywhere')!
    assert.isNull(nobody.averagePercentage)
    assert.equal(nobody.weight, 0)
    assert.equal(report.opponents[report.opponents.length - 1].leader, 'Nobody, Anywhere')

    assert.equal(report.deck.leader, A.leader)
  })

  test('the games need no deck of the reader', async ({ client, assert }) => {
    await seed()
    const response = await client
      .post('/api/v1/meta/practice')
      .json({ q: scope, csv: csv([`"${B.leader}","${B.base}",1,1,50`]) })
    response.assertStatus(200)
    assert.isNull(response.body().data.deck)
    assert.isNull(response.body().data.opponents[0].tournament)
  })

  test('a file that is not the export is refused', async ({ client }) => {
    const response = await client
      .post('/api/v1/meta/practice')
      .json({ q: scope, csv: 'Leader,Base\nA,B' })
    response.assertStatus(422)
    response.assertBodyContains({ code: 'E_PRACTICE_UNREADABLE' })
  })
})
