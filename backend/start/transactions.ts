import { RouteGroup, RouteResource, BriskRoute } from '@adonisjs/core/http'
import { middleware } from '#start/kernel'

/**
 * Gives every route its transaction, right before its controller and after everything
 * else the route asks for.
 *
 * What comes first either answers by itself or needs a connection of its own, and must not
 * find the request already holding one:
 *
 * - the public cache answers most reads from memory, and makes the others wait for whoever
 *   is computing the same answer;
 * - the limiters keep their counters in the database;
 * - authentication updates the token's row, and opened before it every request from one
 *   browser took that lock for its whole length.
 *
 * With a dozen connections, a dozen such requests at once leave each waiting for a
 * connection that another one holds. It froze the API in September, and again in December.
 */
export function openTransactionsLast(routes: RouteGroup) {
  for (const route of routes.routes) {
    if (route instanceof RouteGroup) openTransactionsLast(route)
    else if (route instanceof RouteResource) route.use('*', middleware.transaction())
    else if (route instanceof BriskRoute) route.route?.use(middleware.transaction())
    else route.use(middleware.transaction())
  }
}
