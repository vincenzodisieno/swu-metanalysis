import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import TournamentManager from '#managers/tournament_manager'
import transactionService from '#services/transaction_service'
import Entry from '#models/entry'
import type { ScrapedTournamentData } from '#managers/scraper_manager'

const SEEDS = ['First Seed', 'Second Seed', 'Third Seed', 'Fourth Seed']

const player = (name: string) => ({
  name,
  leader: 'Sabine Wren',
  base: 'Energy Conversion Lab',
  decklistUrl: null,
  decklistData: null,
})

const match = (a: string, b: string, winner: string) => ({
  player1: player(a),
  player2: player(b),
  winner,
  score: winner === a ? [2, 1, 0] : [1, 2, 0],
})

/**
 * A top 4 whose final the second seed won, imported with the standings melee
 * still served from the semifinals - the top seed first.
 */
function scraped(): ScrapedTournamentData {
  return {
    tournament: {
      type: 'Regional Championship',
      players: 4,
      set: 'HMW',
      date: '2026-10-31',
      location: 'Test',
      country: 'Netherlands',
      structure: '',
      meleeLink: 'https://melee.gg/Tournament/View/799001',
      format: 'Premier',
    },
    leaderboard: SEEDS.map((name, i) => ({
      rank: i + 1,
      playerName: name,
      leader: 'Sabine Wren',
      base: 'Energy Conversion Lab',
      decklistUrl: null,
      decklistData: null,
    })),
    rounds: [
      {
        roundName: 'Semifinals',
        matches: [
          match('First Seed', 'Fourth Seed', 'First Seed'),
          match('Second Seed', 'Third Seed', 'Second Seed'),
        ],
      },
      { roundName: 'Finals', matches: [match('First Seed', 'Second Seed', 'Second Seed')] },
    ],
  } as unknown as ScrapedTournamentData
}

test.group('Top cut on import', () => {
  test('the winner of the final is ranked first over the standings', async ({ assert }) => {
    const trx = await db.transaction()

    try {
      const ranks = await transactionService.runWithTrx(trx, async () => {
        const tournament = await new TournamentManager().import(scraped())
        const entries = await Entry.query({ client: trx })
          .where('tournamentId', tournament.id)
          .preload('player')

        return Object.fromEntries(entries.map((entry) => [entry.player.name, entry.rank]))
      })

      assert.deepEqual(ranks, {
        'First Seed': 2,
        'Second Seed': 1,
        'Third Seed': 3,
        'Fourth Seed': 4,
      })
    } finally {
      await trx.rollback()
    }
  })

  test('the import records how many went through the first cut', async ({ assert }) => {
    const trx = await db.transaction()

    try {
      const tournament = await transactionService.runWithTrx(trx, () =>
        new TournamentManager().import(scraped())
      )

      assert.equal(tournament.cutSize, 4)
    } finally {
      await trx.rollback()
    }
  })
})
