import type Player from '#models/player'
import { PLAYER_READ_FIELDS } from '#models/player'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class PlayerTransformer extends BaseTransformer<Player> {
  toObject() {
    const extras = this.resource.$extras
    const games = Number(extras.gamePlayed ?? 0)
    const matches = Number(extras.matchCount ?? 0)

    return {
      ...this.pick(this.resource, PLAYER_READ_FIELDS),
      tournamentCount: Number(extras.tournamentCount ?? 0),
      matchCount: matches,
      games,
      // Game win rate, the same measure the meta table ranks archetypes by.
      gameWinPercentage:
        games > 0 ? Number(((Number(extras.gameWins ?? 0) / games) * 100).toFixed(1)) : 0,
      /*
       * The database's figure, which counts a draw as half a win - the measure
       * every other rate on this site uses, and the one the sortable column and
       * the corrected rate are built on. Recomputed here without the draws, it
       * disagreed with both: a player read 65.6 raw and 68.6 corrected, and a
       * correction that raises a rate above the field average is not one.
       */
      matchWinPercentage: Number(extras.matchWinPercentage ?? 0),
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
