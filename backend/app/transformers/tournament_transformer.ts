import type Tournament from '#models/tournament'
import { TOURNAMENT_READ_FIELDS } from '#models/tournament'
import { ROUND_READ_FIELDS } from '#models/round'
import { MATCH_READ_FIELDS } from '#models/match'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class TournamentTransformer extends BaseTransformer<Tournament> {
  toObject() {
    return {
      ...this.pick(this.resource, TOURNAMENT_READ_FIELDS),
      rounds: (this.resource.rounds ?? []).map((round) => ({
        ...this.pick(round, ROUND_READ_FIELDS),
        matches: (round.matches ?? []).map((match) => this.pick(match, MATCH_READ_FIELDS)),
      })),
    }
  }
}
