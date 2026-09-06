import SitemapManager, { isSitemapResource } from '#managers/sitemap_manager'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * The addresses this site would like indexed, for the frontend to write out as
 * XML.
 *
 * Public like everything it describes: a sitemap that needed a session would
 * describe pages a crawler could not read anyway.
 */
export default class SitemapController {
  async index({}: HttpContext) {
    return { data: await new SitemapManager().counts() }
  }

  /**
   * The archetypes, which are pairs rather than rows and therefore not one of
   * the id-based resources above.
   */
  async archetypes({}: HttpContext) {
    return { data: await new SitemapManager().archetypes() }
  }

  async show({ params, request, response }: HttpContext) {
    if (!isSitemapResource(params.resource)) {
      return response.notFound({ errors: [{ message: 'Unknown resource' }] })
    }

    const page = Number(request.input('page', 1)) || 1
    const size = Number(request.input('perPage', 0)) || undefined

    return { data: await new SitemapManager().segment(params.resource, page, size) }
  }
}
