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
      matchWinPercentage:
        matches > 0 ? Number(((Number(extras.matchWins ?? 0) / matches) * 100).toFixed(1)) : 0,
      latestArchetype: (extras.latestArchetype as string | null) ?? null,
      lastSeen: (extras.lastSeen as string | null) ?? null,
    }
  }
}
