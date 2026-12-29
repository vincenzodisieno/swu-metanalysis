import { createHash } from 'node:crypto'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import env from '#start/env'
import UsageEvent from '#models/usage_event'
import { SLOW_REQUEST, type Audience, type Device, type UsageEventName } from '#constants/usage'

type PageEvent = { name: UsageEventName; route?: string; path?: string; detail?: string }

export type PageReport = {
  device: Device
  locale: string
  referrer?: string
  events: PageEvent[]
}

/**
 * Writes down what readers open and use.
 *
 * On its own connection, never in the request's transaction, and never throwing: a count
 * that fails must not cost anybody their page.
 */
class UsageService {
  async record(ctx: HttpContext, report: PageReport): Promise<void> {
    await this.write(ctx, async () => {
      const visitor = visitorOf(ctx)
      const audience = await audienceOf(ctx)
      return report.events.map((event) => ({
        ...event,
        visitor,
        audience,
        device: report.device,
        locale: report.locale,
        referrer: report.referrer,
      }))
    })
  }

  async recordSlowRequest(ctx: HttpContext, elapsed: number): Promise<void> {
    await this.write(ctx, async () => [
      {
        name: SLOW_REQUEST,
        visitor: visitorOf(ctx),
        audience: await audienceOf(ctx),
        device: 'desktop',
        locale: '',
        route: ctx.route?.pattern ?? ctx.request.url(),
        path: recordablePath(ctx).slice(0, 300),
        value: elapsed,
      },
    ])
  }

  private async write(
    ctx: HttpContext,
    describe: () => Promise<Partial<UsageEvent>[]>
  ): Promise<void> {
    if (isRobot(ctx)) return
    try {
      await UsageEvent.createMany(await describe(), { client: db.connection() })
    } catch (error) {
      logger.warn({ err: error }, 'could not record usage')
    }
  }
}

/** The address as it may be written down: one that carries a token is a key, not a page. */
export function recordablePath(ctx: HttpContext, withQuery = false): string {
  const pattern = ctx.route?.pattern
  return pattern?.includes(':token') ? pattern : ctx.request.url(withQuery)
}

/**
 * The same reader on the same day, and nobody tomorrow.
 *
 * The day and the app's key are part of the hash, so two days cannot be joined and the
 * address behind it cannot be guessed from outside.
 */
function visitorOf(ctx: HttpContext): string {
  const day = new Date().toISOString().slice(0, 10)
  const agent = ctx.request.header('user-agent') ?? ''
  return createHash('sha256')
    .update([env.get('APP_KEY').release(), day, ctx.request.ip(), agent].join('|'))
    .digest('hex')
    .slice(0, 32)
}

/** Anybody with a permission runs the site, and is counted apart from who reads it. */
async function audienceOf(ctx: HttpContext): Promise<Audience> {
  const user = ctx.auth?.user
  if (!user || user.isGuest) return 'visitor'
  const permissions = await user.loadPermissions()
  return permissions.size > 0 ? 'admin' : 'member'
}

export const ROBOTS =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|python|axios|indexer/i
const isRobot = (ctx: HttpContext) => ROBOTS.test(ctx.request.header('user-agent') ?? 'bot')

export default new UsageService()
