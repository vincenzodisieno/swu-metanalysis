export const PERMISSION_SLUGS = {
  ROLES_MANAGE: 'roles.manage',
  USERS_VIEW: 'users.view',
  USERS_MANAGE: 'users.manage',
  JOBS_VIEW: 'jobs.view',
  CARDS_AUDIT: 'cards.audit',
} as const

export type PermissionSlug = (typeof PERMISSION_SLUGS)[keyof typeof PERMISSION_SLUGS]

export const PERMISSIONS: { slug: PermissionSlug; name: string }[] = [
  { slug: PERMISSION_SLUGS.ROLES_MANAGE, name: 'Manage roles' },
  { slug: PERMISSION_SLUGS.USERS_VIEW, name: 'View users' },
  { slug: PERMISSION_SLUGS.USERS_MANAGE, name: 'Manage users' },
  { slug: PERMISSION_SLUGS.JOBS_VIEW, name: 'View job runs' },
  { slug: PERMISSION_SLUGS.CARDS_AUDIT, name: 'Audit unresolved card names' },
]
