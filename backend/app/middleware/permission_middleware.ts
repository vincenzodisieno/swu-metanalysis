import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Permission middleware denies access unless the authenticated
 * user holds every permission slug passed in options.
 */
export default class PermissionMiddleware {
  async handle(ctx: HttpContext, next: NextFn, options: { permissions: string[] }) {
    const user = ctx.auth.getUserOrFail()
    const grantedSlugs = await user.loadPermissions()

    const hasAllPermissions = options.permissions.every((slug) => grantedSlugs.has(slug))
    if (!hasAllPermissions) {
      return ctx.response.forbidden({ message: 'Insufficient permissions' })
    }

    return next()
  }
}
