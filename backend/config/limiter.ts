import env from '#start/env'
import { defineConfig, stores } from '@adonisjs/limiter'

/**
 * The counters live in Postgres rather than Redis: the queue already runs on
 * the database driver, so there is no Redis to assume, and the write volume of
 * a rate limiter on a handful of unauthenticated routes is nothing next to
 * what the importer does.
 */
const limiterConfig = defineConfig({
  default: env.get('LIMITER_STORE'),

  stores: {
    database: stores.database({ tableName: 'rate_limits' }),

    // Tests share one transaction that is rolled back afterwards; counters
    // that survived it would leak a limit from one test into the next.
    memory: stores.memory({}),
  },
})

export default limiterConfig

declare module '@adonisjs/limiter/types' {
  export interface LimitersList extends InferLimiters<typeof limiterConfig> {}
}
