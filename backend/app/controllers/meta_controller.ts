import MetaManager from '#managers/meta_manager'
import { deckCardsValidator } from '#validators/meta'
import type { HttpContext } from '@adonisjs/core/http'

export default class MetaController {
  async deckScores({}: HttpContext) {
    const manager = new MetaManager()

    return { data: await manager.getDeckScores() }
  }

  async deckCards({ request }: HttpContext) {
    const { leader, base } = await request.validateUsing(deckCardsValidator)
    const manager = new MetaManager()

    return { data: await manager.getDeckCards(leader, base) }
  }
}
