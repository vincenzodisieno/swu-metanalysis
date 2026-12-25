import { DateTime } from 'luxon'
import ErrorReport from '#models/error_report'
import transactionService from '#services/transaction_service'

const LIST_LIMIT = 100

export default class ErrorReportManager {
  /** The problems still open, or the ones closed; what happened last comes first. */
  async list(resolved = false): Promise<ErrorReport[]> {
    const query = ErrorReport.query({ client: transactionService.getTransaction() })
    if (resolved) query.whereNotNull('resolved_at')
    else query.whereNull('resolved_at')
    return query.orderBy('last_seen_at', 'desc').limit(LIST_LIMIT)
  }

  /** Closed until it happens again; see ErrorReportService. */
  async resolve(id: number): Promise<ErrorReport> {
    const report = await ErrorReport.findOrFail(id, {
      client: transactionService.getTransaction(),
    })
    report.resolvedAt = DateTime.now()
    return report.save()
  }
}
