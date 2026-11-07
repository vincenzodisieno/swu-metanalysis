import WishlistManager from '#managers/wishlist_manager'
import {
  addCatalogWishesValidator,
  addWishesValidator,
  setWishValidator,
  shareWishlistValidator,
  updateWishValidator,
} from '#validators/wishlist'
import type { HttpContext } from '@adonisjs/core/http'

/** Every method reads the owner off the session, like the collection's. */
export default class WishlistController {
  async index({ auth }: HttpContext) {
    return { data: await new WishlistManager().list(auth.getUserOrFail()) }
  }

  async shareState({ auth }: HttpContext) {
    return { data: await new WishlistManager().shareState(auth.getUserOrFail()) }
  }

  async share({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(shareWishlistValidator)
    return { data: await new WishlistManager().share(auth.getUserOrFail(), payload) }
  }

  /** Somebody's wishlist by its link; the reader is whoever is signed in, if anyone. */
  async shared({ auth, params }: HttpContext) {
    return { data: await new WishlistManager().shared(String(params.token), auth.user ?? null) }
  }

  async forCard({ auth, params }: HttpContext) {
    return { data: await new WishlistManager().forCard(auth.getUserOrFail(), params.id) }
  }

  async set({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(setWishValidator)
    return { data: await new WishlistManager().set(auth.getUserOrFail(), payload) }
  }

  async addMany({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(addWishesValidator)
    return { data: await new WishlistManager().addMany(auth.getUserOrFail(), payload) }
  }

  /** Every card a catalog view shows; see WishlistManager.addCatalog. */
  async addCatalog({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(addCatalogWishesValidator)
    return { data: await new WishlistManager().addCatalog(auth.getUserOrFail(), payload) }
  }

  async update({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(updateWishValidator)
    return { data: await new WishlistManager().update(auth.getUserOrFail(), params.id, payload) }
  }

  async destroy({ auth, params }: HttpContext) {
    await new WishlistManager().remove(auth.getUserOrFail(), params.id)
    return { data: { deleted: true } }
  }
}
