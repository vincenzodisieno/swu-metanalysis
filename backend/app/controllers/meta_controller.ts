import MetaManager from '#managers/meta_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class MetaController {
  async deckScores({}: HttpContext) {
    const manager = new MetaManager()

    return { data: await manager.getDeckScores() }
  }
}
