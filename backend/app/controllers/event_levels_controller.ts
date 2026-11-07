import EventLevelManager from '#managers/event_level_manager'
import { updateEventLevelsValidator } from '#validators/event_level'
import type { HttpContext } from '@adonisjs/core/http'

export default class EventLevelsController {
  async index() {
    return { data: await new EventLevelManager().list() }
  }

  async update({ request }: HttpContext) {
    const payload = await request.validateUsing(updateEventLevelsValidator)
    return { data: await new EventLevelManager().update(payload) }
  }
}
