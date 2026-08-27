import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import TournamentManager from '#managers/tournament_manager'
import transactionService from '#services/transaction_service'
import Entry from '#models/entry'
import type { ScrapedTournamentData } from '#managers/scraper_manager'

let seq = 0

const list = () => ({
  leader: 'Sabine Wren',
  base: 'Energy Conversion Lab',
  mainDeck: [{ name: 'Vanquish', quantity: 3 }],
  sideboard: [{ name: 'Rival Squadron', quantity: 2 }],
})

/**
 * A tournament as melee answers when the organizer publishes decklists on the
 * standings but not on the pairings.
 *
 * That combination is not a corner case: it is how 637 entries ended up holding
 * a decklist URL and no cards at all. The pairing rows name the players and
 * nothing else, so the standings are the only path a list can travel.
 */
function scraped(withListsInPairings: boolean, format = 'Premier'): ScrapedTournamentData {
  const url = `https://melee.gg/Decklist/View/${seq}`

  const player = (name: string) => ({
    name,
    leader: 'Sabine Wren',
    base: 'Energy Conversion Lab',
    decklistUrl: withListsInPairings ? url : null,
    decklistData: withListsInPairings ? list() : null,
  })

  return {
    tournament: {
      type: 'Planetary Qualifier',
      players: 2,
      set: 'ASH',
      date: '2026-06-01',
      location: 'Test',
      country: 'Italy',
      structure: '3 Rounds Swiss',
      meleeLink: `https://melee.gg/Tournament/View/${700000 + seq++}`,
      format,
    },
    leaderboard: [
      {
        rank: 1,
        playerName: 'Winner',
        leader: 'Sabine Wren',
        base: 'Energy Conversion Lab',
        decklistUrl: url,
        decklistData: list(),
      },
      {
        rank: 2,
        playerName: 'Runner Up',
        leader: 'Boba Fett',
        base: 'Data Vault',
        decklistUrl: null,
        decklistData: null,
      },
    ],
    rounds: [
      {
        roundName: 'Round 1',
        matches: [
          {
            player1: player('Winner'),
            player2: player('Runner Up'),
            // The winner is named, not indexed, and the score is a triple of
            // games won, lost and drawn - see buildMatchRows.
            winner: 'Winner',
            score: [2, 0, 0],
          },
        ],
      },
    ],
  } as unknown as ScrapedTournamentData
}

/**
 * Runs inside a transaction of its own, and throws it away.
 *
 * The manager reaches for the request's transaction, and there is no request
 * here; rolling back at the end keeps the rows out of the database the rest of
 * the suite reads.
 */
async function importedEntry(data: ScrapedTournamentData, playerName: string) {
  const trx = await db.transaction()

  try {
    return await transactionService.runWithTrx(trx, async () => {
      const tournament = await new TournamentManager().import(data)
      const entry = await Entry.query({ client: trx })
        .where('tournamentId', tournament.id)
        .whereHas('player', (query) => query.where('name', playerName))
        .preload('cards')
        .firstOrFail()

      return entry
    })
  } finally {
    await trx.rollback()
  }
}

async function imported(data: ScrapedTournamentData, playerName: string) {
  const entry = await importedEntry(data, playerName)
  return entry.cards
}

test.group('Decklists on import', () => {
  test('a list published only on the standings still lands on the entry', async ({ assert }) => {
    const cards = await imported(scraped(false), 'Winner')
    const main = cards.filter((card) => card.zone === 'main')

    // Before this, the URL was stored and the cards reached nobody: the fetched
    // list was attached to pairing players only, and these pairings carry none.
    assert.lengthOf(main, 1)
    assert.equal(main[0].name, 'Vanquish')
    assert.equal(main[0].quantity, 3)
    assert.lengthOf(
      cards.filter((card) => card.zone === 'side'),
      1
    )
  })

  test('a player with no list anywhere still has none', async ({ assert }) => {
    // The fix must not invent cards for somebody who published nothing.
    assert.lengthOf(await imported(scraped(false), 'Runner Up'), 0)
  })

  test('the pairing path still works on its own', async ({ assert }) => {
    assert.isNotEmpty(await imported(scraped(true), 'Winner'))
  })

  test('a Limited event records no deck at all', async ({ assert }) => {
    // melee publishes the pool a player opened, not a deck they chose, and it is
    // wrong often enough to be worth less than the archetype counts it lands in.
    const entry = await importedEntry(scraped(true, 'Limited'), 'Winner')

    assert.isEmpty(entry.cards)
    assert.isNull(entry.decklistUrl)
    assert.isNull(entry.leaderCardId)
    assert.isNull(entry.baseCardId)
    // The pair every meta query reads as "no archetype"; see KNOWN.
    assert.equal(entry.leaderName, 'Unknown')
    assert.equal(entry.baseName, 'Unknown')
  })

  test('a Limited event still keeps its players and standings', async ({ assert }) => {
    const entry = await importedEntry(scraped(true, 'Limited'), 'Winner')

    // Only the deck goes. The event still happened and somebody still won it.
    assert.equal(entry.rank, 1)
  })
})
