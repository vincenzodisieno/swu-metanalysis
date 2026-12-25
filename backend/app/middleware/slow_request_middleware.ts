import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { SLOW_REQUEST_MS } from '#constants/usage'
import usage from '#services/usage_service'

/** Keeps the answers a reader had to wait for, so that they can be made faster. */
export default class SlowRequestMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const startedAt = performance.now()
    await next()
    const elapsed = Math.round(performance.now() - startedAt)
    if (elapsed >= SLOW_REQUEST_MS) await usage.recordSlowRequest(ctx, elapsed)
  }
}
