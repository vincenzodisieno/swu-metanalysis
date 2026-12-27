import { IMPORT_MELEE_KEY, SOCIAL_POSTS_KEY, SOCIAL_STORIES_KEY } from '#constants/jobs'
import { CURIOSITY_HOURS } from '#constants/social'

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
    key: SOCIAL_POSTS_KEY,
    label: 'anteprima',
    cron: '15 12 * * 1-5',
    timezone: ROME,
    payload: { publish: 'no' },
    why: 'Writes the two posts of the day after the morning import, so that whoever runs the page has time to read them, change a caption or turn one down.',
  },
  {
    key: SOCIAL_POSTS_KEY,
    label: 'pranzo',
    cron: '30 13 * * 1-5',
    timezone: ROME,
    payload: { slot: 'midday' },
    why: 'Lunch in Europe and breakfast across the Atlantic. Not at the weekend, when the middle of the day is for the stories of who is winning.',
  },
  {
    key: SOCIAL_POSTS_KEY,
    label: 'sera',
    cron: '30 18 * * 1-5',
    timezone: ROME,
    payload: { slot: 'evening' },
    why: 'When people are done with work here and at lunch across the Atlantic.',
  },
  {
    key: SOCIAL_POSTS_KEY,
    label: 'weekend',
    cron: '15 23 * * 6',
    timezone: ROME,
    payload: { slot: 'evening' },
    why: 'After the last import of the day: the tournaments that just ended in Europe. Not on Sunday, because Monday tells the weekend whole, American events included.',
  },
  {
    key: SOCIAL_STORIES_KEY,
    label: 'campioni',
    cron: '45 10,13,16,19,22 * * *',
    timezone: ROME,
    why: 'Three quarters of an hour after each import: a story for every champion it brought. On most weekdays there is nobody new and nothing goes out.',
  },
  {
    key: SOCIAL_STORIES_KEY,
    label: 'curiosita-mattina',
    cron: `0 ${CURIOSITY_HOURS.morning} * * *`,
    timezone: ROME,
    payload: { slot: 'morning' },
    why: 'A story lasts a day, so three spread over it keep the page alive between a weekend and the next.',
  },
  {
    key: SOCIAL_STORIES_KEY,
    label: 'curiosita-pomeriggio',
    cron: `0 ${CURIOSITY_HOURS.afternoon} * * 1-5`,
    timezone: ROME,
    payload: { slot: 'afternoon' },
    why: 'Between the two posts. At the weekend the champions have the afternoon.',
  },
  {
    key: SOCIAL_STORIES_KEY,
    label: 'curiosita-sera',
    cron: `0 ${CURIOSITY_HOURS.night} * * 1-5`,
    timezone: ROME,
    payload: { slot: 'night' },
    why: 'The last look at the phone in Europe, the afternoon in America.',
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
