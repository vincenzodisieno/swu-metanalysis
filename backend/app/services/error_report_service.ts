import { createHash } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import { recordablePath, ROBOTS } from '#services/usage_service'
import type { ErrorSource } from '#constants/usage'

export type Failure = {
  source: ErrorSource
  message: string
  stack?: string | null
  route?: string | null
  path?: string | null
  agent?: string | null
}

/**
 * Collects what breaks, wherever it breaks, as one row per distinct problem.
 *
 * On its own connection: the request that failed is about to be rolled back, and the
 * record of its failure must not go with it.
 */
class ErrorReportService {
  async record(failure: Failure): Promise<void> {
    if (isNoise(failure)) return
    try {
      await db.rawQuery(UPSERT, {
        fingerprint: fingerprintOf(failure),
        source: failure.source,
        message: clip(failure.message, 500),
        stack: clip(failure.stack, 6_000),
        route: clip(failure.route, 160),
        path: clip(failure.path, 300),
        agent: clip(failure.agent, 300),
      })
    } catch (error) {
      logger.warn({ err: error }, 'could not record an error report')
    }
  }

  /** The API's own failures. A refusal - a bad request, a missing row - is not one. */
  async recordApiError(error: unknown, ctx: HttpContext): Promise<void> {
    const status = (error as { status?: number }).status ?? 500
    if (status < 500) return
    const cause = error instanceof Error ? error : new Error(String(error))
    await this.record({
      source: 'api',
      message: `${cause.name}: ${cause.message}`,
      stack: cause.stack,
      route: ctx.route ? `${ctx.request.method()} ${ctx.route.pattern}` : null,
      path: recordablePath(ctx, true),
      agent: ctx.request.header('user-agent'),
    })
  }
}

/** Seen again after somebody closed it, a problem is open and news once more. */
const UPSERT = `
  insert into error_reports
    (fingerprint, source, message, stack, route, path, agent, occurrences, first_seen_at, last_seen_at)
  values (:fingerprint, :source, :message, :stack, :route, :path, :agent, 1, now(), now())
  on conflict (fingerprint) do update set
    occurrences = error_reports.occurrences + 1,
    last_seen_at = now(),
    message = excluded.message,
    stack = coalesce(excluded.stack, error_reports.stack),
    path = excluded.path,
    agent = excluded.agent,
    announced_at = case
      when error_reports.resolved_at is null then error_reports.announced_at
    end,
    resolved_at = null`

/**
 * What makes two failures the same problem: where, and saying what.
 *
 * Not the stack, whose file names change at every build; and with the numbers and quoted
 * names taken out, or "no card 41" and "no card 42" would be two problems.
 */
function fingerprintOf(failure: Failure): string {
  const message = failure.message
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/"[^"]*"|'[^']*'/g, '<name>')
    .replace(/\d+/g, '<n>')
    .slice(0, 300)
  return createHash('sha256')
    .update([failure.source, failure.route ?? '', message].join('|'))
    .digest('hex')
}

/**
 * Not ours to fix: the browser's own chatter, extensions, a connection that dropped, and
 * what the apps that open pages inside themselves run in them.
 */
const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /(chrome|moz|safari-web)-extension:/i,
  /AbortError|The user aborted|NetworkError when attempting|Load failed|Failed to fetch$/i,
  /__firefox__|iabjs:|Java object is gone/i,
]

function isNoise({ source, message, stack, agent }: Failure): boolean {
  // A crawler keeps files for days and runs pages made of two versions. What is really
  // broken breaks for the readers too.
  if (source === 'browser' && ROBOTS.test(agent ?? '')) return true
  const beginning = stack?.slice(0, 500) ?? ''
  return NOISE.some((pattern) => pattern.test(message) || pattern.test(beginning))
}

const clip = (text: string | null | undefined, limit: number) => text?.slice(0, limit) ?? null

export default new ErrorReportService()
