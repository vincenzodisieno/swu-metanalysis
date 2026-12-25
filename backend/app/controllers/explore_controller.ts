import ExploreManager from '#managers/explore_manager'
import { exploreValidator } from '#validators/explore'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

export default class ExploreController {
  async index({ request }: HttpContext) {
    const { [LIST_QUERY_PARAM]: encoded, ...question } =
      await request.validateUsing(exploreValidator)

    return {
      data: await new ExploreManager().explore({
        ...question,
        filters: decodeListQuery(encoded).filters,
      }),
    }
  }
}
