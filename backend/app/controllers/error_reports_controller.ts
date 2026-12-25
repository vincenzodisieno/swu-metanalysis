import ErrorReportManager from '#managers/error_report_manager'
import ErrorReportTransformer from '#transformers/error_report_transformer'
import errorReports from '#services/error_report_service'
import { errorListValidator, errorReportValidator } from '#validators/usage'
import type { HttpContext } from '@adonisjs/core/http'

export default class ErrorReportsController {
  async index({ request, serialize }: HttpContext) {
    const { resolved } = await request.validateUsing(errorListValidator)
    return serialize(
      ErrorReportTransformer.transform(await new ErrorReportManager().list(resolved))
    )
  }

  async store({ request, response }: HttpContext) {
    const failure = await request.validateUsing(errorReportValidator)
    await errorReports.record({ ...failure, agent: request.header('user-agent') })
    return response.noContent()
  }

  async resolve({ params, serialize }: HttpContext) {
    return serialize(
      ErrorReportTransformer.transform(await new ErrorReportManager().resolve(params.id))
    )
  }
}
