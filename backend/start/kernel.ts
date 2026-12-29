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
  () => import('@adonisjs/shield/shield_middleware'),
  () => import('#middleware/cookie_auth_middleware'),
  () => import('@adonisjs/auth/initialize_auth_middleware'),
  () => import('#middleware/silent_auth_middleware'),
  () => import('#middleware/user_middleware'),
  // After the auth middlewares, which is what puts a user on the context.
  () => import('#middleware/guest_middleware'),
])

export const middleware = router.named({
  auth: () => import('#middleware/auth_middleware'),
  permission: () => import('#middleware/permission_middleware'),
  publicCache: () => import('#middleware/public_cache_middleware'),
  // Not chosen route by route: see openTransactionsLast in start/transactions.ts.
  transaction: () => import('#middleware/transaction_middleware'),
})
