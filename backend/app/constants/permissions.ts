/**
 * Single source of truth for permission slugs - used by route middleware,
 * the role/permission seeder, and the frontend (via the `$shared` alias)
 * for UI permission gating. Framework-free: safe to import at runtime
 * from the frontend bundle, not just as types.
 */
export const PERMISSION_SLUGS = {
  ROLES_MANAGE: 'roles.manage',
  USERS_VIEW: 'users.view',
  USERS_MANAGE: 'users.manage',
  JOBS_VIEW: 'jobs.view',
} as const

export type PermissionSlug = (typeof PERMISSION_SLUGS)[keyof typeof PERMISSION_SLUGS]

export const PERMISSIONS: { slug: PermissionSlug; name: string }[] = [
  { slug: PERMISSION_SLUGS.ROLES_MANAGE, name: 'Manage roles' },
  { slug: PERMISSION_SLUGS.USERS_VIEW, name: 'View users' },
  { slug: PERMISSION_SLUGS.USERS_MANAGE, name: 'Manage users' },
  { slug: PERMISSION_SLUGS.JOBS_VIEW, name: 'View job runs' },
]
