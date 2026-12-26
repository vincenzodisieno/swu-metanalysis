import FollowingManager from '#managers/following_manager'
import WeeklyDigestManager from '#managers/weekly_digest_manager'
import {
  claimPlayerValidator,
  followDeckValidator,
  followingScopeValidator,
  followPlayerValidator,
  unsubscribeValidator,
  weeklyMailValidator,
} from '#validators/following'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

/** Every method reads the reader off the session, like the collection's. */
export default class FollowingController {
  async index({ auth, request }: HttpContext) {
    const scope = await request.validateUsing(followingScopeValidator)
    const { filters } = decodeListQuery(scope[LIST_QUERY_PARAM])
    return { data: await new FollowingManager().overview(auth.getUserOrFail(), filters) }
  }

  /** The choices alone, for the buttons on the pages of a deck and of a player. */
  async choices({ auth }: HttpContext) {
    return { data: await new FollowingManager().choices(auth.getUserOrFail()) }
  }

  async claimPlayer({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(claimPlayerValidator)
    return { data: await new FollowingManager().claimPlayer(auth.getUserOrFail(), payload) }
  }

  async followPlayer({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(followPlayerValidator)
    return { data: await new FollowingManager().followPlayer(auth.getUserOrFail(), payload) }
  }

  async followDeck({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(followDeckValidator)
    return { data: await new FollowingManager().followDeck(auth.getUserOrFail(), payload) }
  }

  async weeklyMail({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(weeklyMailValidator)
    return { data: await new FollowingManager().setWeeklyMail(auth.getUserOrFail(), payload) }
  }

  /**
   * The way out of the weekly mail, for whoever holds a link from one of them. No session:
   * the button beside the sender in a mail program calls this by itself.
   */
  async unsubscribe({ request, response }: HttpContext) {
    const { token } = await request.validateUsing(unsubscribeValidator)
    const stopped = await new WeeklyDigestManager().unsubscribe(token)
    if (!stopped) return response.notFound({ errors: [{ message: 'This link is not valid' }] })
    return { data: { subscribed: false } }
  }
}
