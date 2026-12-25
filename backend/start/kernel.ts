import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'

server.errorHandler(() => import('#exceptions/handler'))

server.use([
  () => import('#middleware/slow_request_middleware'),
  () => import('#middleware/force_json_response_middleware'),
  () => import('#middleware/container_bindings_middleware'),
  () => import('@adonisjs/cors/cors_middleware'),
])

router.use([
  () => import('#middleware/locale_middleware'),
  () => import('@adonisjs/core/bodyparser_middleware'),
  () => import('@adonisjs/session/session_middleware'),
  () => import('@adonisjs/shield/shield_middleware'),
  () => import('#middleware/cookie_auth_middleware'),
  () => import('@adonisjs/auth/initialize_auth_middleware'),
  () => import('#middleware/silent_auth_middleware'),
  () => import('#middleware/user_middleware'),
  // After the auth middlewares, which is what puts a user on the context.
  () => import('#middleware/guest_middleware'),
  /*
   * Last, after authentication, and not first as it used to be.
   *
   * The access-token provider writes through the request's transaction whenever
   * one is open, and verifying a token updates its row. Opened first, every
   * request from the same browser took that row lock inside a transaction that
   * lasted the whole request - and then asked the pool for a second connection
   * to load the user. A logged-in home page sends a dozen requests at once with
   * one token: the first held the lock waiting for a connection, the other
   * eleven held every connection waiting for the lock, and the API froze until
   * swarm killed it. Six times in three days.
   *
   * Out here, authentication runs in autocommit, one connection at a time, and
   * the lock lasts one statement. Logging in and out still write their tokens
   * inside the transaction: that happens in the controllers, after this.
   */
  () => import('#middleware/transaction_middleware'),
])

export const middleware = router.named({
  auth: () => import('#middleware/auth_middleware'),
  permission: () => import('#middleware/permission_middleware'),
  publicCache: () => import('#middleware/public_cache_middleware'),
})
