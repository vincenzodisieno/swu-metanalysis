import PlayerManager from '#managers/player_manager'
import PlayerTransformer from '#transformers/player_transformer'
import { listPlayersValidator } from '#validators/player'
import type { HttpContext } from '@adonisjs/core/http'

export default class PlayersController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listPlayersValidator)
    const manager = new PlayerManager()
    const players = await manager.list(params)

    return serialize(PlayerTransformer.paginate(players.all(), players.getMeta()))
  }

  async show({ params }: HttpContext) {
    const manager = new PlayerManager()

    return { data: await manager.getWithTournaments(params.id) }
  }
}
