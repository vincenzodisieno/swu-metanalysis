import { ErrorReportSchema } from '#database/schema'
import type { ErrorSource } from '#constants/usage'

export default class ErrorReport extends ErrorReportSchema {
  declare source: ErrorSource
}

export const ERROR_REPORT_READ_FIELDS = [
  'id',
  'source',
  'message',
  'stack',
  'route',
  'path',
  'agent',
  'occurrences',
  'firstSeenAt',
  'lastSeenAt',
  'resolvedAt',
] as const
