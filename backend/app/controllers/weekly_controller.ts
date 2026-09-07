import { DateTime } from 'luxon'
import WeeklyManager from '#managers/weekly_manager'
import {
  archetypeMovementValidator,
  weekendPulseValidator,
  weeklyReportValidator,
  weeksValidator,
} from '#validators/weekly'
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
   * How one archetype moved over the last closed weekend.
   *
   * Answers null-ish - a 404 - where the deck was not played last weekend at
   * all: "no movement" and "not there" are different facts, and the page draws
   * nothing rather than a zero that would read as the first.
   */
  async archetype({ request, response }: HttpContext) {
    const params = await request.validateUsing(archetypeMovementValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    const movement = await new WeeklyManager().getArchetypeMovement(
      params.leader,
      params.base,
      filters
    )
    if (!movement) return response.notFound({ errors: [{ message: 'Not played last week' }] })

    return { data: movement }
  }

  /**
   * The weekend while it is still filling up.
   *
   * Its own endpoint rather than the report: a page that refreshes itself every
   * few minutes must not run the whole report each time, and half a Sunday has
   * no new cards and no matchup shifts to report anyway.
   */
  async pulse({ request }: HttpContext) {
    const params = await request.validateUsing(weekendPulseValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    const manager = new WeeklyManager()

    const week = params.week ?? (DateTime.now().toISODate() as string)

    return { data: await manager.getWeekendPulse(week, filters) }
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
