import StatusManager from '#managers/status_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class StatusController {
  async show({ response }: HttpContext) {
    // A monitor polling through a cache would be told the app was fine for as
    // long as the cache lived.
    response.header('cache-control', 'no-store')
    return { data: await new StatusManager().report() }
  }
}
