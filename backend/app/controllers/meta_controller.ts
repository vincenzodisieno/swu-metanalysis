import MetaManager from '#managers/meta_manager'
import {
  cardHighlightsValidator,
  cardMetaValidator,
  deckCardsValidator,
  deckMatchupsValidator,
  deckScoresValidator,
  deckTrendValidator,
  matchupsValidator,
} from '#validators/meta'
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

  async deckMatchups({ request }: HttpContext) {
    const params = await request.validateUsing(deckMatchupsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getDeckMatchups(params.leader, params.base, filters) }
  }

  async cardMeta({ request }: HttpContext) {
    const params = await request.validateUsing(cardMetaValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getCardMeta(params.cardId, filters) }
  }

  async cardHighlights({ request }: HttpContext) {
    const params = await request.validateUsing(cardHighlightsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getCardHighlights(filters, params.limit) }
  }

  async deckTrend({ request }: HttpContext) {
    const params = await request.validateUsing(deckTrendValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getDeckTrend(filters, params.bucket, params.limit ?? null) }
  }

  async deckCards({ request }: HttpContext) {
    const params = await request.validateUsing(deckCardsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    const opponent =
      params.oppLeader && params.oppBase ? { leader: params.oppLeader, base: params.oppBase } : null

    return { data: await manager.getDeckCards(params.leader, params.base, filters, opponent) }
  }
}
