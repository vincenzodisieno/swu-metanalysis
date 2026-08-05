import MetaManager from '#managers/meta_manager'
import { deckCardsValidator, deckScoresValidator, matchupsValidator } from '#validators/meta'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

export default class MetaController {
  async deckScores({ request }: HttpContext) {
    const params = await request.validateUsing(deckScoresValidator)
    const manager = new MetaManager()

    return { data: await manager.getDeckScores(decodeListQuery(params[LIST_QUERY_PARAM]).filters) }
  }

  async matchups({ request }: HttpContext) {
    const params = await request.validateUsing(matchupsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getMatchups(params.limit ?? null, filters) }
  }

  async deckCards({ request }: HttpContext) {
    const params = await request.validateUsing(deckCardsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getDeckCards(params.leader, params.base, filters) }
  }
}
