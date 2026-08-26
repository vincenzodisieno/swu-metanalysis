import MissingDataManager from '#managers/missing_data_manager'
import { repairDayValidator } from '#validators/missing_data'
import type { HttpContext } from '@adonisjs/core/http'

export default class MissingDataController {
  async index({}: HttpContext) {
    const manager = new MissingDataManager()

    return {
      data: await manager.summary(),
      days: await manager.brokenDays(),
    }
  }

  async repair({ request, auth, response }: HttpContext) {
    const { date } = await request.validateUsing(repairDayValidator)
    const job = await new MissingDataManager().repairDay(date, auth.user?.id)

    if (!job) {
      // Nothing left on that day: somebody else already repaired it, or the
      // page was open long enough for the nightly import to get there first.
      return response.unprocessableEntity({
        errors: [{ message: 'Nothing left to re-import on that day.' }],
      })
    }

    return { data: { jobId: job.jobId, date } }
  }
}
