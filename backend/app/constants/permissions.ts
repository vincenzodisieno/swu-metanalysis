/**
 * Every permission the app can check, named once.
 *
 * The slugs are what `roles` grant and what `middleware.permission()` and the
 * frontend's `permissionsState` compare against, so a new capability is a line
 * here plus a line in the seeder's output - never a string typed twice.
 *
 * The first four come from the base, because the base ships the screens that
 * need them. Everything below them belongs to this app.
 */
export const PERMISSION_SLUGS = {
  ROLES_MANAGE: 'roles.manage',
  USERS_VIEW: 'users.view',
  USERS_MANAGE: 'users.manage',
  JOBS_VIEW: 'jobs.view',
  CARDS_AUDIT: 'cards.audit',
  FORMAT_CHANGES_MANAGE: 'format-changes.manage',
  ORGANIZERS_CONTACT: 'organizers.contact',
  ORGANIZERS_WRITE_TO: 'organizers.write-to',
  EVENT_LEVELS_MANAGE: 'event-levels.manage',
  USAGE_VIEW: 'usage.view',
  FEEDBACK_MANAGE: 'feedback.manage',
  SOCIAL_MANAGE: 'social.manage',
} as const

export type PermissionSlug = (typeof PERMISSION_SLUGS)[keyof typeof PERMISSION_SLUGS]

export const PERMISSIONS: { slug: PermissionSlug; name: string }[] = [
  { slug: PERMISSION_SLUGS.ROLES_MANAGE, name: 'Manage roles' },
  { slug: PERMISSION_SLUGS.USERS_VIEW, name: 'View users' },
  { slug: PERMISSION_SLUGS.USERS_MANAGE, name: 'Manage users' },
  { slug: PERMISSION_SLUGS.JOBS_VIEW, name: 'View job runs' },
  { slug: PERMISSION_SLUGS.CARDS_AUDIT, name: 'Audit unresolved card names' },
  { slug: PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE, name: 'Record bans and rotations' },
  { slug: PERMISSION_SLUGS.ORGANIZERS_CONTACT, name: 'See organizer contact details' },
  {
    slug: PERMISSION_SLUGS.ORGANIZERS_WRITE_TO,
    name: 'Write to organizers about missing standings',
  },
  { slug: PERMISSION_SLUGS.EVENT_LEVELS_MANAGE, name: 'Order the event levels' },
  { slug: PERMISSION_SLUGS.USAGE_VIEW, name: 'See how the site is used and what breaks' },
  { slug: PERMISSION_SLUGS.FEEDBACK_MANAGE, name: 'Read and answer what readers write' },
  { slug: PERMISSION_SLUGS.SOCIAL_MANAGE, name: 'Run the Instagram page' },
]
