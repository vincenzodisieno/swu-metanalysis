import type Player from '#models/player'
import { PLAYER_READ_FIELDS } from '#models/player'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class PlayerTransformer extends BaseTransformer<Player> {
  toObject() {
    return {
      ...this.pick(this.resource, PLAYER_READ_FIELDS),
      tournamentCount: Number(this.resource.$extras.tournamentCount ?? 0),
    }
  }
}
