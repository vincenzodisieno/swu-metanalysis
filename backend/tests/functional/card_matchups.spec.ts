import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import CardMatchupManager, { type CardMatchups } from '#managers/card_matchups'
import { archetypeKey } from '#managers/meta_manager'
import transactionService from '#services/transaction_service'
import type { ListFilter } from '#constants/list_query'
import type { Winner } from '#constants/matches'
import DeckCard from '#models/deck_card'
import Entry from '#models/entry'
import Match from '#models/match'
import Player from '#models/player'
import Round from '#models/round'
import Tournament from '#models/tournament'

const DECK = { leader: 'Sabine Wren', base: 'Energy Conversion Lab' }
const RIVAL = { leader: 'Darth Vader', base: 'Cunning' }
const RIVAL_KEY = archetypeKey(RIVAL.leader, RIVAL.base)

/** A set nobody plays, so that the field is only what the test puts in it. */
const SET: ListFilter = { field: 'set', operator: 'eq', value: 'TEST-FIELD' }

type Score = { wins: number; losses: number; draws?: number }

function winnerOf(wins: number, losses: number): Winner {
  if (wins === losses) return 'draw'
  return wins > losses ? 'player' : 'opponent'
}

async function event() {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 6,
    set: String(SET.value),
    date: DateTime.fromISO('2026-06-01'),
    location: 'Test',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${Date.now()}`,
    country: 'Italy',
    format: 'Premier',
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })

  let seq = 0
  const enter = async (deck: typeof DECK, rank: number) => {
    const player = await Player.create({ name: `Player ${tournament.id}-${seq++}` })
    return Entry.create({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: deck.leader,
      baseName: deck.base,
      rank,
    })
  }
  const side = (entry: Entry, opponent: Entry, { wins, losses, draws = 0 }: Score) => ({
    roundId: round.id,
    entryId: entry.id,
    opponentEntryId: opponent.id,
    winner: winnerOf(wins, losses),
    wins,
    losses,
    draws,
  })
  /** Both rows, as the import writes them: a deck with no row of its own is not in the field. */
  const play = async (entry: Entry, opponent: Entry, score: Score) => {
    const mirrored = { ...score, wins: score.losses, losses: score.wins }
    await Match.create({ ...side(entry, opponent, score), original: true })
    await Match.create({ ...side(opponent, entry, mirrored), original: false })
  }
  const run = (entry: Entry, name: string, zone: 'main' | 'side' = 'main') =>
    DeckCard.create({ entryId: entry.id, name, quantity: 1, zone })
  return { enter, play, run }
}

async function read(filters: ListFilter[]): Promise<CardMatchups> {
  const trx = await db.transaction()
  try {
    return await transactionService.runWithTrx(trx, () =>
      new CardMatchupManager().forArchetype(DECK.leader, DECK.base, filters)
    )
  } finally {
    await trx.rollback()
  }
}

test.group('What the cards did against each opponent', () => {
  test('games are counted by zone, and a draw agreed on is none', async ({ assert }) => {
    const { enter, play, run } = await event()
    const having = await enter(DECK, 1)
    const lacking = await enter(DECK, 2)
    const rival = await enter(RIVAL, 3)
    await run(having, 'Vanquish')
    await run(having, 'Takedown', 'side')
    await run(lacking, 'Takedown')
    await play(having, rival, { wins: 2, losses: 1 })
    await play(having, rival, { wins: 0, losses: 0, draws: 3 })
    await play(lacking, rival, { wins: 0, losses: 2 })

    const { opponents, withCard } = await read([SET])
    const met = opponents.find((opponent) => opponent.key === RIVAL_KEY)
    assert.containsSubset(met, { won: 2, lost: 3 })
    assert.deepEqual(withCard.get('main:Vanquish')?.get(RIVAL_KEY), { won: 2, lost: 1 })
    assert.deepEqual(withCard.get('side:Takedown')?.get(RIVAL_KEY), { won: 2, lost: 1 })
    assert.deepEqual(withCard.get('main:Takedown')?.get(RIVAL_KEY), { won: 0, lost: 2 })
  })

  test('reading only the winners does not change who is met', async ({ assert }) => {
    const { enter, play, run } = await event()
    const winner = await enter(DECK, 1)
    const last = await enter(DECK, 20)
    const rival = await enter(RIVAL, 21)
    await run(winner, 'Vanquish')
    await run(last, 'Vanquish')
    await play(winner, rival, { wins: 2, losses: 0 })
    await play(last, rival, { wins: 0, losses: 2 })

    const winners: ListFilter = { field: 'placement', operator: 'lte', value: 1 }
    const everybody = await read([SET])
    const onlyWinners = await read([SET, winners])

    const relevanceIn = ({ opponents }: CardMatchups) =>
      opponents.find((opponent) => opponent.key === RIVAL_KEY)?.relevance
    assert.isAbove(relevanceIn(everybody) ?? 0, 0)
    assert.equal(relevanceIn(onlyWinners), relevanceIn(everybody))
    assert.deepEqual(onlyWinners.withCard.get('main:Vanquish')?.get(RIVAL_KEY), {
      won: 2,
      lost: 0,
    })
  })
})
