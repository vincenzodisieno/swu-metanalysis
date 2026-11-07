import WishlistManager from '#managers/wishlist_manager'
import WishlistGoalManager from '#managers/wishlist_goal_manager'
import {
  addWishesValidator,
  goalMissingValidator,
  wishGoalValidator,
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

  async clearComplete({ auth }: HttpContext) {
    return { data: await new WishlistManager().clearComplete(auth.getUserOrFail()) }
  }

  async goals({ auth }: HttpContext) {
    return { data: await new WishlistGoalManager().goals(auth.getUserOrFail()) }
  }

  async storeGoal({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(wishGoalValidator)
    return { data: await new WishlistGoalManager().create(auth.getUserOrFail(), payload) }
  }

  async destroyGoal({ auth, params }: HttpContext) {
    await new WishlistGoalManager().remove(auth.getUserOrFail(), params.id)
    return { data: { deleted: true } }
  }

  async goalMissing({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(goalMissingValidator)
    return new WishlistGoalManager().missing(auth.getUserOrFail(), params.id, payload)
  }

  /** What one goal of a shared wishlist is missing, with what the reader could give. */
  async sharedGoalMissing({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(goalMissingValidator)
    return new WishlistManager().sharedGoal(
      String(params.token),
      params.id,
      auth.user ?? null,
      payload
    )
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
