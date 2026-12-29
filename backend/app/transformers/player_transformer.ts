import type Player from '#models/player'
import { PLAYER_READ_FIELDS } from '#models/player'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class PlayerTransformer extends BaseTransformer<Player> {
  toObject() {
    const extras = this.resource.$extras
    return {
      ...this.pick(this.resource, PLAYER_READ_FIELDS),
      tournamentCount: Number(extras.tournamentCount ?? 0),
      matchCount: Number(extras.matchCount ?? 0),
      // Over games, as recorded; `rating` below is the same rate corrected.
      winPercentage: Number(extras.winPercentage ?? 0),
      /*
       * The three the ranking is actually read by, corrected for how much each
       * player has played; see PlayerManager.readPriors. Null rather than zero
       * where there is nothing behind them: a player with no match has no rate,
       * and a zero would be read as a bad one.
       */
      rating: extras.rating === null || extras.rating === undefined ? null : Number(extras.rating),
      conversion:
        extras.conversion === null || extras.conversion === undefined
          ? null
          : Number(extras.conversion),
      /** What the player's events made likely; the baseline `conversion` is read on. */
      expectedConversion:
        extras.expectedConversion === null || extras.expectedConversion === undefined
          ? null
          : Number(extras.expectedConversion),
      /** The figure shown and sorted by, as on the meta table: `conversion` over its baseline. */
      conversionLift:
        extras.conversionLift === null || extras.conversionLift === undefined
          ? null
          : Number(Number(extras.conversionLift).toFixed(2)),
      consistency:
        extras.consistency === null || extras.consistency === undefined
          ? null
          : Number(extras.consistency),
      /** The denominators, so a corrected rate can be read against its evidence. */
      cutEntries: Number(extras.cutEntries ?? 0),
      cutMade: Number(extras.cutMade ?? 0),
      playedEvents: Number(extras.playedEvents ?? 0),
      winningEvents: Number(extras.winningEvents ?? 0),
      /** Finishes from 16 players up; see PALMARES_EVENT. */
      titles: Number(extras.titles ?? 0),
      top8: Number(extras.top8 ?? 0),
      latestDeck:
        (extras.latestDeck as { leader: string; base: string; aspect: string | null } | null) ??
        null,
      lastSeen: (extras.lastSeen as string | null) ?? null,
    }
  }
}
