import WindowManager from '#managers/window_manager'
import { windowsValidator } from '#validators/weekly'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * The scopes worth one click, with the size of the sample each would give.
 *
 * Public: choosing how much of the archive to read is the first thing anybody
 * does here, signed in or not.
 */
export default class WindowsController {
  async index({ request }: HttpContext) {
    const params = await request.validateUsing(windowsValidator)

    return {
      data: await new WindowManager().getWindows(decodeListQuery(params[LIST_QUERY_PARAM]).filters),
    }
  }
}
