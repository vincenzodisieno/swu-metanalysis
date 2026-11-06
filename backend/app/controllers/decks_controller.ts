import { Exception } from '@adonisjs/core/exceptions'
import DeckImportManager from '#managers/deck_import_manager'
import SavedDeckManager from '#managers/saved_deck_manager'
import {
  analyzeDeckValidator,
  createSavedDeckValidator,
  savedDeckScopeValidator,
  shareSavedDeckValidator,
  updateSavedDeckValidator,
} from '#validators/deck'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

export default class DecksController {
  /** A pasted list read against the meta, for anybody; see DeckImportManager. */
  async analyze({ request }: HttpContext) {
    const params = await request.validateUsing(analyzeDeckValidator)
    const manager = new DeckImportManager()
    const parsed = manager.parse(params.source)
    if (!parsed.ok) {
      throw new Exception(
        parsed.reason === 'empty' ? 'The list is empty' : 'The list could not be read',
        { status: 422, code: parsed.reason === 'empty' ? 'E_DECK_EMPTY' : 'E_DECK_UNREADABLE' }
      )
    }
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    const analysis = await manager.analyze(parsed.deck, filters)
    // Lines that name no card at all are not a list, whatever shape they had.
    const slots = [analysis.leader, analysis.base, ...analysis.main, ...analysis.side]
    if (!slots.some((slot) => slot?.card)) {
      throw new Exception('No card in the list matched the catalog', {
        status: 422,
        code: 'E_DECK_UNREADABLE',
      })
    }
    return { data: analysis }
  }

  async index({ auth }: HttpContext) {
    return { data: await new SavedDeckManager().list(auth.getUserOrFail()) }
  }

  async show({ auth, params, request }: HttpContext) {
    const scope = await request.validateUsing(savedDeckScopeValidator)
    const filters = decodeListQuery(scope[LIST_QUERY_PARAM]).filters
    return { data: await new SavedDeckManager().get(auth.getUserOrFail(), params.id, filters) }
  }

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(createSavedDeckValidator)
    return { data: await new SavedDeckManager().create(auth.getUserOrFail(), payload) }
  }

  async update({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(updateSavedDeckValidator)
    return { data: await new SavedDeckManager().update(auth.getUserOrFail(), params.id, payload) }
  }

  async share({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(shareSavedDeckValidator)
    return { data: await new SavedDeckManager().share(auth.getUserOrFail(), params.id, payload) }
  }

  async destroy({ auth, params }: HttpContext) {
    await new SavedDeckManager().remove(auth.getUserOrFail(), params.id)
    return { data: { deleted: true } }
  }

  /** A list somebody shared, by its link alone. */
  async shared({ params, request }: HttpContext) {
    const scope = await request.validateUsing(savedDeckScopeValidator)
    const filters = decodeListQuery(scope[LIST_QUERY_PARAM]).filters
    return { data: await new SavedDeckManager().shared(String(params.token), filters) }
  }
}
