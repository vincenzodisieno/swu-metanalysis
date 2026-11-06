import CollectionManager from '#managers/collection_manager'
import {
  addCollectionItemValidator,
  coverageValidator,
  setPrintingValidator,
  updateCollectionItemValidator,
} from '#validators/collection'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Every method reads the owner off the session, never off the request: a
 * collection is one person's, and a user id in a payload is a request to read
 * somebody else's.
 */
export default class CollectionController {
  async index({ auth }: HttpContext) {
    return { data: await new CollectionManager().list(auth.getUserOrFail()) }
  }

  /** Everything about one card: printings held, and who is holding them. */
  async forCard({ auth, params }: HttpContext) {
    return { data: await new CollectionManager().forCard(auth.getUserOrFail(), params.id) }
  }

  /** A list held against the reader's collection; see CollectionManager.coverage. */
  async coverage({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(coverageValidator)
    return { data: await new CollectionManager().coverage(auth.getUserOrFail(), payload) }
  }

  /** Copies, worth and expansions; see CollectionManager.summary. */
  async summary({ auth }: HttpContext) {
    return { data: await new CollectionManager().summary(auth.getUserOrFail()) }
  }

  /** Counts only, for the catalog to draw on every tile; see CollectionManager.owned. */
  async owned({ auth }: HttpContext) {
    return { data: await new CollectionManager().owned(auth.getUserOrFail()) }
  }

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(addCollectionItemValidator)

    return { data: await new CollectionManager().add(auth.getUserOrFail(), payload) }
  }

  /** "Of this printing I have N", asked from the catalog; see setPrinting. */
  async setPrinting({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(setPrintingValidator)
    const manager = new CollectionManager()

    return { data: await manager.setPrinting(auth.getUserOrFail(), params.id, payload) }
  }

  async update({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(updateCollectionItemValidator)

    return { data: await new CollectionManager().update(auth.getUserOrFail(), params.id, payload) }
  }

  async destroy({ auth, params }: HttpContext) {
    await new CollectionManager().remove(auth.getUserOrFail(), params.id)

    return { message: 'Removed from your collection' }
  }
}
