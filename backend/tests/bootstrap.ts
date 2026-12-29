import { assert } from '@japa/assert'
import { apiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import type { Config } from '@japa/runner/types'
import { pluginAdonisJS } from '@japa/plugin-adonisjs'
import limiter from '@adonisjs/limiter/services/main'
import { dbAssertions } from '@adonisjs/lucid/plugins/db'
import testUtils from '@adonisjs/core/services/test_utils'
import { authApiClient } from '@adonisjs/auth/plugins/api_client'
import type { Registry } from '../.adonisjs/client/registry/schema.d.ts'

declare module '@japa/api-client/types' {
  interface RoutesRegistry extends Registry {}
}

export const plugins: Config['plugins'] = [
  assert(),
  pluginAdonisJS(app),
  dbAssertions(app),
  apiClient(),
  authApiClient(app),
]

export const runnerHooks: Required<Pick<Config, 'setup' | 'teardown'>> = {
  setup: [],
  teardown: [],
}

/**
 * Every suite runs inside a transaction that is rolled back; only some need a
 * server.
 *
 * `unit` was left out of both, and the transaction is not the server's business
 * - a unit test that writes still writes. `resolve_translated_names` builds
 * catalog rows to resolve names against, and they stayed: 295 of them in the
 * development database, one batch per run, each adding printings of names like
 * "Boba Fett" that the real catalog holds once. Enough of those and a name that
 * reached a single card reaches several, which is how the art of a real card
 * quietly stopped resolving.
 *
 * Nothing about a unit test says it may write outside a transaction. It said so
 * only by omission, which is the kind of rule nobody reads.
 */
export const configureSuite: Config['configureSuite'] = (suite) => {
  if (['browser', 'functional', 'e2e'].includes(suite.name)) {
    suite.setup(() => testUtils.httpServer().start())
  }

  suite.onGroup((group) => {
    group.each.setup(() => testUtils.db().withGlobalTransaction())
    // Every test signs in from the same address: the quota of one would run out in another.
    group.each.setup(() => limiter.clear())
  })
}
