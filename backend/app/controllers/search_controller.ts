import SearchManager from '#managers/search_manager'
import { searchValidator } from '#validators/search'
import type { HttpContext } from '@adonisjs/core/http'

export default class SearchController {
  async index({ request }: HttpContext) {
    const { text } = await request.validateUsing(searchValidator)
    return { data: await new SearchManager().search(text) }
  }
}
