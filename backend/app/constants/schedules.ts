import { IMPORT_MELEE_KEY } from '#constants/jobs'

/**
 * When every job runs, declared here rather than clicked into the jobs page.
 *
 * A schedule is not a preference: it is the reason a number on the site is
 * fresh, and until now it lived only in the production database. Nobody reading
 * this repository could tell whether the weekly report went out before or after
 * the import that fills it, and a machine rebuilt from scratch came up with no
 * cadence at all.
 *
 * Declared, not merely documented: `schedules:sync` applies this list, and the
 * id of a schedule is `key:label`, so re-applying it is idempotent - the same
 * entry edited here moves the existing schedule instead of adding a second one.
 * The label is therefore the identity and must not be reworded lightly.
 *
 * Nothing here deletes a schedule somebody made by hand. `schedules:sync
 * --prune` does, on purpose and only when asked.
 */
export type ScheduleDefinition = {
  /** The job's registry key. */
  key: string
  /** Its identity. Renaming one creates a second schedule and orphans the first. */
  label: string
  cron: string
  timezone: string
  payload?: Record<string, unknown>
  /** Why it runs when it runs, for whoever reads this next. */
  why: string
}

const ROME = 'Europe/Rome'

export const SCHEDULES: ScheduleDefinition[] = [
  {
    key: 'import-cards',
    label: 'catalogo',
    cron: '0 3 * * *',
    timezone: ROME,
    why: 'Before every import that resolves a card name against it.',
  },
  {
    key: 'import-upcoming',
    label: 'calendario',
    cron: '30 4 * * *',
    timezone: ROME,
    why: 'The announced events, read before the day starts. The listing is edited by hand upstream, so once a day is as fast as it can move.',
  },
  {
    key: IMPORT_MELEE_KEY,
    label: 'recupero',
    cron: '0 5 * * 1',
    timezone: ROME,
    payload: { daysBack: 8 },
    why: 'Monday: eight days back, to pick up the standings and decklists an organiser uploaded late. Runs before the daily one so the week is whole by the time anything reads it.',
  },
  {
    key: IMPORT_MELEE_KEY,
    label: 'giornaliero',
    cron: '0 9 * * *',
    timezone: ROME,
    payload: { daysBack: 2 },
    why: 'Yesterday and the day before: melee fills in late, and re-importing a day is free - updateOrCreate on meleeLink rebuilds what it finds.',
  },
  {
    /*
     * The weekend, while it is happening. This is the one run whose window ends
     * today rather than yesterday: the live weekend tile and the standings on a
     * Sunday evening are only as current as this.
     */
    key: IMPORT_MELEE_KEY,
    label: 'weekend',
    cron: '0 13,16,19,22 * * 6,0',
    timezone: ROME,
    payload: { daysBack: 1, through: 'today' },
    why: 'Saturday and Sunday, every three hours through the afternoon and evening: the events being played now, while somebody is watching them arrive.',
  },
  {
    key: 'announce-weekly',
    label: 'report-settimanale',
    cron: '0 12 * * 1',
    timezone: ROME,
    why: 'Monday, after both Monday imports have had time to finish. At 10:00 it was one hour behind the daily import, and a Monday with thirty large events would have posted a report about the week before.',
  },
  {
    key: 'weekly-digest',
    label: 'mail-settimanale',
    cron: '30 12 * * 1',
    timezone: ROME,
    why: 'Right after the report it links to, for the same reason that one waits until noon.',
  },
  {
    key: 'site-report',
    label: 'mattina',
    cron: '30 8 * * *',
    timezone: ROME,
    why: 'At the start of the day, when somebody can still do something about it. It posts only the errors nobody has been told about, and the visits on Mondays.',
  },
  {
    key: 'import-articles',
    label: 'notizie',
    cron: '0 18 * * *',
    timezone: ROME,
    why: 'The publisher posts during its own working day; the evening catches it.',
  },
  {
    key: 'import-card-prices',
    label: 'mattino',
    cron: '0 7 * * *',
    timezone: 'UTC',
    why: 'Twice a day, twelve hours apart, so a price series has two points a day whichever side of the world the shop is on.',
  },
  {
    key: 'import-card-prices',
    label: 'sera',
    cron: '0 22 * * *',
    timezone: 'UTC',
    why: 'See the morning run.',
  },
  {
    key: 'backfill-card-prices',
    label: 'backfill',
    cron: '0 2 * * 0',
    timezone: ROME,
    why: 'Sunday night, when nothing else is running: it walks the whole catalog.',
  },
  {
    key: 'verify-decklists',
    label: 'controllo liste',
    cron: '0 6 * * 1',
    timezone: ROME,
    why: "After Monday's import of the week just played, and before anybody reads it: a page melee has restyled is found by us rather than by a reader who notices a card nobody plays.",
  },
]
