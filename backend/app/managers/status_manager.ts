import CardManager from '#managers/card_manager'
import transactionService from '#services/transaction_service'

export type JobStatus = {
  /** The job's class name, which is how a run that got as far as running knows itself. */
  name: string
  lastSuccessAt: string | null
  lastFailureAt: string | null
  /** The most recent outcome was a failure. */
  failing: boolean
}

export type StatusReport = {
  database: { latencyMs: number }
  jobs: JobStatus[]
  unresolvedCards: number
  checkedAt: string
}

const ISO = `'YYYY-MM-DD"T"HH24:MI:SS"Z"'`

/**
 * Whether the app is doing its job, in the terms an outside monitor can check.
 *
 * Only outcomes and times: no error text, no payload. An error message carries
 * whatever the code put in it - a URL, a query, a path on the server - and this
 * answers anyone who asks. The jobs page, behind its permission, has the rest.
 */
export default class StatusManager {
  async report(): Promise<StatusReport> {
    const trx = transactionService.getTransaction()

    /*
     * There is no "down" branch, and there cannot be one: the request's
     * transaction is opened before the controller runs, so an unreachable
     * database fails the request before it gets here. An error status is
     * therefore the answer to "is the database there" - which is what a monitor
     * reads anyway.
     */
    const started = performance.now()
    await trx.rawQuery('select 1')
    const latencyMs = Math.round(performance.now() - started)

    // Finished runs only: the row a dispatch writes is named by its label and
    // still queued, and is not an outcome.
    const jobs = await trx.rawQuery(
      `select job_name as name,
              to_char(max(finished_at) filter (where status = 'completed') at time zone 'UTC', ${ISO})
                as "lastSuccessAt",
              to_char(max(finished_at) filter (where status = 'failed') at time zone 'UTC', ${ISO})
                as "lastFailureAt"
       from job_runs
       where status in ('completed', 'failed')
       group by job_name
       order by job_name`
    )

    return {
      database: { latencyMs },
      jobs: (jobs.rows as Record<string, string | null>[]).map((row) => ({
        name: String(row.name),
        lastSuccessAt: row.lastSuccessAt,
        lastFailureAt: row.lastFailureAt,
        // Same format on both sides, so the strings order like the times.
        failing:
          row.lastFailureAt !== null &&
          (row.lastSuccessAt === null || row.lastFailureAt > row.lastSuccessAt),
      })),
      unresolvedCards: await new CardManager().unresolvedCount(),
      checkedAt: new Date().toISOString(),
    }
  }
}
