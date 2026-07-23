import TournamentManager from '#managers/tournament_manager'
import TournamentTransformer from '#transformers/tournament_transformer'
import { listTournamentsValidator } from '#validators/tournament'
import type { HttpContext } from '@adonisjs/core/http'

export default class TournamentsController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listTournamentsValidator)
    const manager = new TournamentManager()
    const tournaments = await manager.list(params)

    return serialize(TournamentTransformer.paginate(tournaments.all(), tournaments.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new TournamentManager()
    const tournament = await manager.get(params.id)

    return serialize(TournamentTransformer.transform(tournament))
  }
}
