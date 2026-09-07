import UpcomingManager, { CALENDAR_WEEKS } from '#managers/upcoming_manager'
import { upcomingCalendarValidator } from '#validators/upcoming'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * The weekends that have not happened yet.
 *
 * Public, like the results: what is on next Saturday is the one question this
 * app can answer before the fact, and it is the reason to open it on a Tuesday.
 */
export default class UpcomingController {
  async index({ request }: HttpContext) {
    const params = await request.validateUsing(upcomingCalendarValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    /*
     * Format and country carried over from the reader's scope, and nothing
     * else. The listing spells both the way the archive stores them - "Premier",
     * "Denmark" - so the two agree without a translation table. Set and date do
     * not apply: an announced event has no set until it is played, and the dates
     * are what the calendar is.
     */
    const one = (field: string) => {
      const found = filters.find(
        (filter) => filter.field === field && !Array.isArray(filter.value)
      )?.value
      return found === undefined || found === null ? undefined : String(found)
    }

    return {
      data: await new UpcomingManager().getCalendar(
        { format: one('format'), country: one('country') },
        params.weeks ?? CALENDAR_WEEKS
      ),
    }
  }
}
