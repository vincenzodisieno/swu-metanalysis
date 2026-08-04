import CardManager from '#managers/card_manager'
import CardTransformer from '#transformers/card_transformer'
import { listCardsValidator } from '#validators/card'
import type { HttpContext } from '@adonisjs/core/http'

export default class CardsController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listCardsValidator)
    const manager = new CardManager()
    const cards = await manager.list(params)

    return serialize(CardTransformer.paginate(cards.all(), cards.getMeta()))
  }

  /**
   * Deliberately not paginated: the client fetches this once and keeps it, so
   * that rendering a sixty-card decklist costs no further requests.
   */
  async art({}: HttpContext) {
    return { data: await new CardManager().artIndex() }
  }
}
