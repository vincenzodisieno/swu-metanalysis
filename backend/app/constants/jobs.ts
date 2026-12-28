/**
 * Every job the queue can run, keyed by the JS class name - that is what
 * `@boringnode/queue` writes into `job_runs.job_name` on dispatch (see
 * `BaseJob`), not the dispatch key in `app/jobs/registry.ts`. Kept as its own
 * list, rather than derived from the registry, so this file stays free of the
 * registry's job-class imports and can be reached from the frontend.
 */
export const JOB_NAMES = [
  'ImportMeleeTournaments',
  'ImportSwuCards',
  'ImportCardPrices',
  'BackfillCardPrices',
  'ImportCardmarketPrices',
  'ImportSwuArticles',
] as const

export type JobName = (typeof JOB_NAMES)[number]

/**
 * The dispatch key of the melee import, spelled once.
 *
 * Here rather than in `app/jobs/registry.ts` for the same reason the list above
 * is: the registry imports every job class, and a job imports the managers it
 * uses - so a manager that needs the key would close a circle and leave the
 * registry half-initialised at boot. This file imports nothing.
 */
export const IMPORT_MELEE_KEY = 'import-melee'

/** Shared with the page that publishes a post by hand. */
export const SOCIAL_POSTS_KEY = 'social-posts'
export const SOCIAL_STORIES_KEY = 'social-stories'
