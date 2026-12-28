import PlayerManager from '#managers/player_manager'
import PlayerYearManager from '#managers/player_year_manager'
import PlayerTransformer from '#transformers/player_transformer'
import {
  listPlayersValidator,
  playerYearValidator,
  showPlayerValidator,
  yearValidator,
} from '#validators/player'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

export default class PlayersController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listPlayersValidator)
    const manager = new PlayerManager()
    const players = await manager.list(params)

    return serialize(PlayerTransformer.paginate(players.all(), players.getMeta()))
  }

  async show({ params, request }: HttpContext) {
    const query = await request.validateUsing(showPlayerValidator)
    const manager = new PlayerManager()
    const filters = decodeListQuery(query[LIST_QUERY_PARAM]).filters

    return { data: await manager.getWithTournaments(params.id, filters) }
  }

  /**
   * What the player plays and how it goes; see PlayerManager.getInsights.
   *
   * Apart from `show` because the page asks for it after it has drawn: four
   * aggregates over every match are not what somebody opening a profile is
   * waiting for.
   */
  async insights({ params, request }: HttpContext) {
    const query = await request.validateUsing(showPlayerValidator)
    const manager = new PlayerManager()
    const filters = decodeListQuery(query[LIST_QUERY_PARAM]).filters

    return { data: await manager.getInsights(params.id, filters) }
  }

  async year({ params }: HttpContext) {
    const { id, year } = await playerYearValidator.validate(params)
    return { data: await new PlayerYearManager().read(id, year) }
  }

  async overview({ params }: HttpContext) {
    const { year } = await yearValidator.validate(params)
    return { data: await new PlayerYearManager().overview(year) }
  }
}
