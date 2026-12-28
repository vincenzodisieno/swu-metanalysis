import { test } from '@japa/runner'
import Entry from '#models/entry'
import Player from '#models/player'
import { hidePlayer } from '#managers/hidden_players'
import type { ScrapedTournamentData } from '#managers/scraper_manager'
import { inTransaction } from '#managers/social/publisher'
import TournamentManager from '#managers/tournament_manager'

const NAME = 'Somebody Who Asked'

const hidden = async () => {
  const player = await Player.create({ name: NAME, profileImageUrl: 'https://example.org/me.jpg' })
  return inTransaction(() => hidePlayer(player.id))
}

/** An event the hidden player goes on to win. */
const nextEvent = () => {
  const seat = (name: string) => ({ name, leader: 'Sabine Wren', base: 'Echo Base' })
  const standing = (rank: number, playerName: string) => ({
    rank,
    playerName,
    leader: 'Sabine Wren',
    base: 'Echo Base',
    profileImageUrl: 'https://example.org/new.jpg',
  })
  return {
    tournament: {
      type: 'Planetary Qualifier',
      players: 2,
      set: 'ASH',
      date: '2026-06-01',
      location: 'Test',
      country: 'Italy',
      structure: '1 Round Swiss',
      meleeLink: 'https://melee.gg/Tournament/View/hidden-player',
      format: 'Premier',
    },
    leaderboard: [standing(1, NAME), standing(2, 'Runner Up')],
    rounds: [
      {
        roundName: 'Round 1',
        matches: [
          { player1: seat(NAME), player2: seat('Runner Up'), winner: NAME, score: [2, 0, 0] },
        ],
      },
    ],
  } as unknown as ScrapedTournamentData
}

test.group('Players who asked not to appear', () => {
  test('the name and the photo are gone, and cannot be read back', async ({ assert }) => {
    const player = await hidden()
    assert.equal(player.name, `Anonymous ${player.id}`)
    assert.isNull(player.profileImageUrl)
    assert.notInclude(JSON.stringify(player), NAME)
    assert.lengthOf(await Player.query().where('name', NAME), 0)
  })

  test('the next tournament goes to the same person, still without a name', async ({ assert }) => {
    const player = await hidden()
    const event = await inTransaction(() => new TournamentManager().import(nextEvent()))

    assert.lengthOf(await Player.query().where('name', NAME), 0)
    const entry = await Entry.query()
      .where({ tournamentId: event.id, rank: 1 })
      .preload('player')
      .firstOrFail()
    assert.equal(entry.playerId, player.id)
    assert.equal(entry.player.name, player.name)
    assert.isNull(entry.player.profileImageUrl)
  })

  test('hiding twice changes nothing', async ({ assert }) => {
    const once = await hidden()
    const twice = await inTransaction(() => hidePlayer(once.id))
    assert.equal(twice.hiddenName, once.hiddenName)
  })
})
