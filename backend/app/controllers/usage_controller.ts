import UsageManager from '#managers/usage_manager'
import usage from '#services/usage_service'
import { usageEventsValidator, usageReportValidator } from '#validators/usage'
import type { HttpContext } from '@adonisjs/core/http'

export default class UsageController {
  async index({ request }: HttpContext) {
    const params = await request.validateUsing(usageReportValidator)
    return { data: await new UsageManager().report(params) }
  }

  async store(ctx: HttpContext) {
    await usage.record(ctx, await ctx.request.validateUsing(usageEventsValidator))
    return ctx.response.noContent()
  }
}
