import type Tournament from '#models/tournament'
import { TOURNAMENT_READ_FIELDS } from '#models/tournament'
import { ROUND_READ_FIELDS } from '#models/round'
import { MATCH_READ_FIELDS } from '#models/match'
import { DECK_READ_FIELDS } from '#models/deck'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class TournamentTransformer extends BaseTransformer<Tournament> {
  toObject() {
    return {
      ...this.pick(this.resource, TOURNAMENT_READ_FIELDS),
      missingDecks: Number(this.resource.$extras.missingDecks ?? 0),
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
