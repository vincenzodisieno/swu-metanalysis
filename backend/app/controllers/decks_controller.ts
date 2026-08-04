import DeckManager from '#managers/deck_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class DecksController {
  async show({ params }: HttpContext) {
    const manager = new DeckManager()

    return { data: await manager.detail(params.id) }
  }
}
