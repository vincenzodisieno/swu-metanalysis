import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import errorReports from '#services/error_report_service'

export default class HttpExceptionHandler extends ExceptionHandler {
  protected debug = !app.inProduction

  async handle(error: unknown, ctx: HttpContext) {
    return super.handle(error, ctx)
  }

  async report(error: unknown, ctx: HttpContext) {
    // Not awaited: the request still holds its connection here, and the report needs
    // another. Waiting for it, twelve failures at once would wait for each other.
    void errorReports.recordApiError(error, ctx)
    return super.report(error, ctx)
  }
}
