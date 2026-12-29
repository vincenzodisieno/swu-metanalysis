import TournamentManager from '#managers/tournament_manager'
import TournamentMetaManager from '#managers/tournament_meta_manager'
import TournamentTransformer from '#transformers/tournament_transformer'
import { listPlacesValidator, listTournamentsValidator } from '#validators/tournament'
import type { HttpContext } from '@adonisjs/core/http'

export default class TournamentsController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listTournamentsValidator)
    const manager = new TournamentManager()
    const tournaments = await manager.list(params)

    return serialize(TournamentTransformer.paginate(tournaments.all(), tournaments.getMeta()))
  }

  /**
   * Where the game is played, by country and venue; see TournamentManager.places.
   *
   * Takes one country and nothing else: the page is either the world or one
   * country, and every other narrowing it could offer would be a filter on a
   * question - "is there anything near me" - that has no other axis.
   */
  async places({ request }: HttpContext) {
    const { country } = await request.validateUsing(listPlacesValidator)

    return { data: await new TournamentManager().places(country) }
  }

  /** The values the filter bar offers; see TournamentManager.facets. */
  async facets({}: HttpContext) {
    return { data: await new TournamentManager().facets() }
  }

  /**
   * What this event played, and what it played differently from its field.
   *
   * On the tournament rather than on meta: the scope is the event itself, and
   * the answer is about it rather than about a card. See TournamentMetaManager.
   */
  async cards({ params }: HttpContext) {
    return { data: await new TournamentMetaManager().cards(Number(params.id)) }
  }

  /** The room's composition against the field of its moment; see TournamentMetaManager. */
  async decks({ params }: HttpContext) {
    return { data: await new TournamentMetaManager().decks(Number(params.id)) }
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new TournamentManager()
    const tournament = await manager.get(params.id)

    return serialize(TournamentTransformer.transform(tournament))
  }
}
