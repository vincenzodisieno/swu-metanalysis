import CardManager from '#managers/card_manager'
import CurrencyManager from '#managers/currency_manager'
import CardTransformer from '#transformers/card_transformer'
import userService from '#services/user_service'
import {
  aliasCardValidator,
  cardPricesValidator,
  listCardsValidator,
  searchCardsValidator,
} from '#validators/card'
import type { HttpContext } from '@adonisjs/core/http'

export default class CardsController {
  /** The printings of one card, for anything that has to name a copy. */
  async printings({ params }: HttpContext) {
    return { data: await new CardManager().printingsOf(params.id) }
  }

  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listCardsValidator)
    const manager = new CardManager()
    const cards = await manager.list(params)

    // One rate for the whole page; see Card.displayRate.
    const rate = await new CurrencyManager().rate()
    for (const card of cards.all()) card.displayRate = rate

    return serialize(CardTransformer.paginate(cards.all(), cards.getMeta()))
  }

  /** Backs every card picker; see CardManager.searchCatalog. */
  async search({ request }: HttpContext) {
    const { q, types } = await request.validateUsing(searchCardsValidator)
    const cards = await new CardManager().searchCatalog(
      q ?? '',
      (types ?? '')
        .split(',')
        .map((type) => type.trim())
        .filter(Boolean)
    )

    return {
      data: cards.map((card) => ({
        id: card.id,
        name: card.name,
        subtitle: card.subtitle,
        set: card.set,
        type: card.type,
      })),
    }
  }

  /** Drives the catalog's set filter; see CardManager.setsInCatalog. */
  async sets({}: HttpContext) {
    return { data: await new CardManager().setsInCatalog() }
  }

  /** Current price and history for one card; drives the catalog's detail view. */
  async prices({ params, request }: HttpContext) {
    const { printing } = await request.validateUsing(cardPricesValidator)
    return { data: await new CardManager().pricesFor(params.id, printing) }
  }

  /**
   * The names the catalog could not answer for, for whoever runs the imports;
   * see CardManager.unresolvedNames.
   */
  async unresolved({}: HttpContext) {
    return { data: await new CardManager().unresolvedNames() }
  }

  /** Answers one of those names by hand; see CardManager.alias. */
  async alias({ request }: HttpContext) {
    const { name, cardId } = await request.validateUsing(aliasCardValidator)
    return { data: await new CardManager().alias(name, cardId, userService.getUserId()) }
  }

  /**
   * Deliberately not paginated: the client fetches this once and keeps it, so
   * that rendering a sixty-card decklist costs no further requests.
   */
  async art({}: HttpContext) {
    return { data: await new CardManager().artIndex() }
  }
}
