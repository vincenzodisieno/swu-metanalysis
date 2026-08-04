import type Tournament from '#models/tournament'
import { TOURNAMENT_READ_FIELDS } from '#models/tournament'
import { ROUND_READ_FIELDS } from '#models/round'
import { MATCH_READ_FIELDS } from '#models/match'
import { DECK_READ_FIELDS } from '#models/deck'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class TournamentTransformer extends BaseTransformer<Tournament> {
  toObject() {
    /*
     * The leaderboard stores the melee decklist URL, not our deck id, so a
     * standings row has no way to link to the decklist on its own. The decks
     * are already preloaded through the rounds, so the mapping is free rather
     * than another query.
     */
    const deckIdByUrl = new Map<string, number>()
    for (const round of this.resource.rounds ?? []) {
      for (const match of round.matches ?? []) {
        for (const deck of [match.playerDeck, match.opponentDeck]) {
          if (deck?.url) deckIdByUrl.set(deck.url, deck.id)
        }
      }
    }

    return {
      ...this.pick(this.resource, TOURNAMENT_READ_FIELDS),
      missingDecks: Number(this.resource.$extras.missingDecks ?? 0),
      leaderboard: (this.resource.leaderboard ?? []).map((entry) => ({
        ...entry,
        deckId: entry.decklistUrl ? (deckIdByUrl.get(entry.decklistUrl) ?? null) : null,
      })),
      rounds: (this.resource.rounds ?? []).map((round) => ({
        ...this.pick(round, ROUND_READ_FIELDS),
        matches: (round.matches ?? []).map((match) => ({
          ...this.pick(match, MATCH_READ_FIELDS),
          playerName: match.player?.name ?? null,
          opponentName: match.opponentPlayer?.name ?? null,
          playerDeck: match.playerDeck ? this.pick(match.playerDeck, DECK_READ_FIELDS) : null,
          opponentDeck: match.opponentDeck ? this.pick(match.opponentDeck, DECK_READ_FIELDS) : null,
        })),
      })),
    }
  }
}
