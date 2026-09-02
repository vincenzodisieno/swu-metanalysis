import CollectionManager from '#managers/collection_manager'
import { addCollectionItemValidator, updateCollectionItemValidator } from '#validators/collection'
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

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(addCollectionItemValidator)

    return { data: await new CollectionManager().add(auth.getUserOrFail(), payload) }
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
