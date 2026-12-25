import type ErrorReport from '#models/error_report'
import { ERROR_REPORT_READ_FIELDS } from '#models/error_report'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class ErrorReportTransformer extends BaseTransformer<ErrorReport> {
  toObject() {
    return this.pick(this.resource, ERROR_REPORT_READ_FIELDS)
  }
}
