import WeeklyManager from '#managers/weekly_manager'
import { weeklyReportValidator, weeksValidator } from '#validators/weekly'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * The week in review, and the weeks there are.
 *
 * Public like the rest of the meta: the whole point of a weekly report is that
 * somebody who has never signed in reads it on Monday and comes back the
 * Monday after.
 */
export default class WeeklyController {
  async index({ request }: HttpContext) {
    const params = await request.validateUsing(weeksValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await new WeeklyManager().getWeeks(filters) }
  }

  /**
   * A week, named or the latest one.
   *
   * Without a week the newest one with tournaments in it is the answer, which
   * is what "this week's report" has to mean on a Monday morning when the
   * import has not run yet.
   */
  async show({ request, response }: HttpContext) {
    const params = await request.validateUsing(weeklyReportValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    const manager = new WeeklyManager()

    const week = params.week ?? (await manager.getLatestWeek(filters))
    if (!week) return response.notFound({ errors: [{ message: 'No week on record' }] })

    return { data: await manager.getWeeklyReport(week, filters) }
  }
}
