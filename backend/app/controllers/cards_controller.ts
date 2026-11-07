import CardManager from '#managers/card_manager'
import CurrencyManager from '#managers/currency_manager'
import CardTransformer from '#transformers/card_transformer'
import userService from '#services/user_service'
import {
  aliasCardValidator,
  assignSlotValidator,
  cardNeighboursValidator,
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

  /**
   * One card, at an address of its own.
   *
   * The catalog's overlay carries the same fields without a request, but an
   * overlay has no URL: it cannot be linked from a decklist, sent to somebody,
   * or indexed. This is the page those three want.
   */
  async show({ params, serialize }: HttpContext) {
    const card = await new CardManager().get(params.id)
    card.displayRate = await new CurrencyManager().rate()

    return serialize(CardTransformer.transform(card))
  }

  async index({ auth, request, serialize }: HttpContext) {
    const params = await request.validateUsing(listCardsValidator)
    // The session's reader, never a field of the request; see forOwner.
    const manager = new CardManager().forOwner(auth.user?.id)
    const cards = await manager.list(params)

    // One rate for the whole page; see Card.displayRate.
    const rate = await new CurrencyManager().rate()
    for (const card of cards.all()) card.displayRate = rate

    return serialize(CardTransformer.paginate(cards.all(), cards.getMeta()))
  }

  /** Where each part of a catalog view starts; see CardManager.catalogIndex. */
  async catalogIndex({ auth, request }: HttpContext) {
    const params = await request.validateUsing(listCardsValidator)
    const parts = await new CardManager().forOwner(auth.user?.id).catalogIndex(params)
    return { data: parts }
  }

  /** The filter panel's traits, keywords and artists; see CardManager.facets. */
  async facets() {
    return { data: await new CardManager().facets() }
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
  /** The cards either side of this one in its set; see CardManager.neighbours. */
  async neighbours({ params, request }: HttpContext) {
    const { version } = await request.validateUsing(cardNeighboursValidator)
    return { data: await new CardManager().neighbours(params.id, version ?? 'Standard') }
  }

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

  /**
   * Every alias, with what it is still earning.
   *
   * Its own page rather than a corner of the unresolved one: an alias is
   * created there and then disappears from view, which is how fifty of them
   * stayed on after the automatic passes had made them redundant.
   */
  async aliases({}: HttpContext) {
    return { data: await new CardManager().aliasVerdicts() }
  }

  /** Takes one away. The name goes back to the unresolved page, which is the point. */
  async removeAlias({ params, response }: HttpContext) {
    const removed = await new CardManager().removeAliases([Number(params.id)])
    if (removed === 0) return response.notFound({ errors: [{ message: 'No such alias' }] })

    return { message: 'Alias removed' }
  }

  /**
   * Answers one slot of one list by hand; see CardManager.assignSlot.
   *
   * Separate from `alias` because the two say different things: an alias is
   * true of every list, this is true of one.
   */
  async assignSlot({ request }: HttpContext) {
    const { entryId, name, cardId } = await request.validateUsing(assignSlotValidator)
    return { data: await new CardManager().assignSlot(entryId, name, cardId) }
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
