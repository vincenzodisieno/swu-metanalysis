import type Tournament from '#models/tournament'
import { TOURNAMENT_READ_FIELDS } from '#models/tournament'
import { ROUND_READ_FIELDS } from '#models/round'
import { MATCH_READ_FIELDS } from '#models/match'
import { ENTRY_READ_FIELDS } from '#models/entry'
import { aspectOf, baseLabel, leaderLabel } from '#managers/entry_manager'
import { recordsFromOriginals } from '#constants/matches'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class TournamentTransformer extends BaseTransformer<Tournament> {
  toObject() {
    /*
     * Entries are sent once, as their own list, and a match refers to them by
     * id. Rounds carry no names, archetypes or decklists of their own: an
     * entry is the single place any of that is recorded, and the client joins
     * the two by id the same way the database does.
     */
    const records = recordsFromOriginals(
      (this.resource.rounds ?? []).flatMap((round) => round.matches ?? [])
    )
    const entries = (this.resource.entries ?? []).map((entry) => ({
      ...this.pick(entry, ENTRY_READ_FIELDS),
      playerName: entry.player?.name ?? '',
      leader: leaderLabel(entry),
      base: baseLabel(entry),
      aspect: aspectOf(entry),
      // Zero means the player registered an archetype but never published the
      // list, which is what the round table greys out.
      cardCount: Number(entry.$extras.cards_count ?? 0),
      // Null where the event published standings and no pairings: there is no
      // record to tell, which is not the same as 0-0-0.
      record: records.get(entry.id) ?? null,
    }))

    return {
      ...this.pick(this.resource, TOURNAMENT_READ_FIELDS),
      // The day the event happened, not an instant on it: sent as YYYY-MM-DD so
      // a reader west of UTC is not shown the day before.
      date: this.resource.date.toISODate(),
      missingDecks: Number(this.resource.$extras.missingDecks ?? 0),
      // Only on the detail, where the relation is preloaded; the list answers
      // with its own subquery-built winner and nothing else.
      organizer: this.resource.organizer
        ? { id: this.resource.organizer.id, name: this.resource.organizer.name }
        : null,
      // Null where the standings were never imported; see TournamentManager.
      winner: (this.resource.$extras.winner ?? null) as {
        playerId: number
        playerName: string
        leader: string
        base: string
        aspect: string
      } | null,
      entries: entries.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity)),
      rounds: (this.resource.rounds ?? []).map((round) => ({
        ...this.pick(round, ROUND_READ_FIELDS),
        matches: (round.matches ?? []).map((match) => this.pick(match, MATCH_READ_FIELDS)),
      })),
    }
  }
}
