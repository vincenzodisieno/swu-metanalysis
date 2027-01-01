import type { ScheduleBuilder } from '@adonisjs/queue'
import ImportMeleeTournaments from '#jobs/import_melee_tournaments'
import ImportSwuCards from '#jobs/import_swu_cards'
import ImportCardPrices from '#jobs/import_card_prices'
import BackfillCardPrices from '#jobs/backfill_card_prices'
import ImportCardmarketPrices from '#jobs/import_cardmarket_prices'
import ImportSwuArticles from '#jobs/import_swu_articles'
import ImportUpcomingTournaments from '#jobs/import_upcoming_tournaments'
import AnnounceWeeklyReport from '#jobs/announce_weekly_report'
import SendSiteReport from '#jobs/send_site_report'
import SendWeeklyDigest from '#jobs/send_weekly_digest'
import FillSocialPage from '#jobs/fill_social_page'
import PublishSocialPosts from '#jobs/publish_social_posts'
import PublishSocialStories from '#jobs/publish_social_stories'
import FollowPlayerNames from '#jobs/follow_player_names'
import VerifyDecklists from '#jobs/verify_decklists'
import TrackMeleeTournament from '#jobs/track_melee_tournament'
import { IMPORT_MELEE_KEY, SOCIAL_POSTS_KEY, SOCIAL_STORIES_KEY } from '#constants/jobs'

export type JobFieldType = 'text' | 'date' | 'daterange'

export type JobField = {
  name: string
  label: string
  type: JobFieldType
  required?: boolean
  placeholder?: string
  hint?: string
}

export type JobDefinition = {
  key: string
  label: string
  job: {
    dispatch(payload: any): PromiseLike<{ jobId: string }>
    schedule(payload: any): ScheduleBuilder
  }
  fields: JobField[]
}

export const JOB_DEFINITIONS: JobDefinition[] = [
  {
    key: IMPORT_MELEE_KEY,
    label: 'Melee import',
    job: ImportMeleeTournaments,
    fields: [
      {
        name: 'dateRange',
        label: 'Date range',
        type: 'daterange',
        hint: 'Optional. Defaults to yesterday. Max 120 days.',
      },
      {
        name: 'daysBack',
        label: 'Days back',
        type: 'text',
        hint: 'Optional. Rolling window ending yesterday — 3 imports the last three days. For schedules, where a fixed range would repeat itself. Ignored if a date range is given.',
      },
      {
        name: 'through',
        label: 'Window ends',
        type: 'text',
        hint: 'Optional. "today" makes the rolling window end on the day in progress, for a run during the weekend itself. Defaults to yesterday.',
      },
      {
        name: 'targetMeleeLinks',
        label: 'Melee links',
        type: 'text',
        hint: 'Optional. Comma-separated melee.gg links to restrict the import',
      },
    ],
  },
  {
    /*
     * One event, followed by its link. Scheduled every few minutes it keeps a
     * tournament current while it is being played, and deleting the schedule is
     * how it stops - see TrackMeleeTournament.
     */
    key: 'track-melee',
    label: 'Follow one tournament',
    job: TrackMeleeTournament,
    fields: [
      {
        name: 'link',
        label: 'Melee link',
        type: 'text',
        hint: 'Required. The event page: https://melee.gg/Tournament/View/<id>',
      },
      {
        name: 'date',
        label: 'Date',
        type: 'text',
        hint: 'Optional. YYYY-MM-DD. Defaults to today in Rome.',
      },
      {
        name: 'type',
        label: 'Type',
        type: 'text',
        hint: 'Optional. Planetary Qualifier, Store Showdown… Defaults to "Tournament".',
      },
      {
        name: 'set',
        label: 'Set',
        type: 'text',
        hint: 'Optional. The set code the event is played in.',
      },
      {
        name: 'country',
        label: 'Country',
        type: 'text',
        hint: 'Optional. As the archive spells it: Italy, USA…',
      },
      {
        name: 'location',
        label: 'Venue',
        type: 'text',
        hint: 'Optional. Where it is being played.',
      },
      {
        name: 'format',
        label: 'Format',
        type: 'text',
        hint: 'Optional. melee states it on the page and wins; this is only the fallback.',
      },
    ],
  },
  {
    key: 'import-cards',
    label: 'Card catalog import',
    job: ImportSwuCards,
    fields: [
      {
        name: 'sets',
        label: 'Sets',
        type: 'text',
        hint: 'Optional. Comma-separated set codes (SOR, SHD, ...). Defaults to all.',
      },
      {
        name: 'locales',
        label: 'Languages',
        type: 'text',
        hint: 'Optional. Comma-separated card languages (it, fr, de, es). Defaults to all of them; en is the catalog itself and is always skipped.',
      },
    ],
  },
  {
    key: 'backfill-card-prices',
    label: 'Card price backfill',
    job: BackfillCardPrices,
    fields: [
      {
        name: 'dateRange',
        label: 'Date range',
        type: 'daterange',
        hint: 'Optional. Defaults to the last 30 days. Max 400. Days already stored are skipped.',
      },
      {
        name: 'daysBack',
        label: 'Days back',
        type: 'text',
        hint: 'Optional. Rolling window ending yesterday — 10 covers the last ten days. For schedules, where a fixed range would repeat itself. Ignored if a date range is given.',
      },
    ],
  },
  {
    key: 'import-card-prices',
    label: 'Card price import',
    job: ImportCardPrices,
    fields: [
      {
        name: 'sets',
        label: 'Sets',
        type: 'text',
        hint: 'Optional. Comma-separated set codes. Defaults to every set in the catalog.',
      },
    ],
  },
  {
    key: 'import-cardmarket-prices',
    label: 'Cardmarket price import',
    job: ImportCardmarketPrices,
    fields: [],
  },
  {
    key: 'import-articles',
    label: 'News import',
    job: ImportSwuArticles,
    fields: [
      {
        name: 'locales',
        label: 'Locales',
        type: 'text',
        hint: 'Optional. Comma-separated locales (en, it). Defaults to both.',
      },
    ],
  },
  {
    key: 'import-upcoming',
    label: 'Announced events import',
    job: ImportUpcomingTournaments,
    fields: [],
  },
  {
    key: 'announce-weekly',
    label: 'Weekly report to Discord',
    job: AnnounceWeeklyReport,
    fields: [
      {
        name: 'week',
        label: 'Week',
        type: 'date',
        hint: 'Optional. Any day inside the week to post. Defaults to the week that just closed.',
      },
      { name: 'format', label: 'Format', type: 'text', hint: 'Optional. Defaults to Premier.' },
    ],
  },
  {
    key: 'weekly-digest',
    label: 'Weekly mail to the readers who asked',
    job: SendWeeklyDigest,
    fields: [
      {
        name: 'week',
        label: 'Week',
        type: 'date',
        hint: 'Optional. Any day inside the week to write about. Defaults to the week that just closed. Nobody is written to twice about one week.',
      },
    ],
  },
  {
    key: SOCIAL_POSTS_KEY,
    label: 'Posts of the day, on Discord and Instagram',
    job: PublishSocialPosts,
    fields: [
      {
        name: 'day',
        label: 'Day',
        type: 'date',
        hint: 'Optional. The day the posts are about. Defaults to today. Nothing is ever published twice.',
      },
      {
        name: 'slot',
        label: 'Hour',
        type: 'text',
        hint: 'Optional. "midday", "afternoon" or "evening". All three without it.',
      },
      {
        name: 'publish',
        label: 'Publish',
        type: 'text',
        hint: 'Optional. "no" writes the posts without publishing them.',
      },
    ],
  },
  {
    key: SOCIAL_STORIES_KEY,
    label: 'Stories, on Discord and Instagram',
    job: PublishSocialStories,
    fields: [
      {
        name: 'day',
        label: 'Day',
        type: 'date',
        hint: 'Optional. Defaults to today. Tells the champions of the last three days who have no story yet.',
      },
      {
        name: 'slot',
        label: 'Curiosity',
        type: 'text',
        hint: 'Optional. "morning", "noon", "afternoon", "dusk" or "night" writes a curiosity instead of the champions.',
      },
    ],
  },
  {
    key: 'social-fill',
    label: 'Fill the Instagram page and Discord',
    job: FillSocialPage,
    fields: [
      {
        name: 'dateRange',
        label: 'Days',
        type: 'daterange',
        hint: 'Days that are over, seven at most. Publishes their posts and the story of every champion, from the oldest. Nothing is ever published twice.',
      },
    ],
  },
  {
    key: 'site-report',
    label: 'Site report to Discord',
    job: SendSiteReport,
    fields: [],
  },
  {
    key: 'player-names',
    label: 'Players who changed name',
    job: FollowPlayerNames,
    fields: [
      {
        name: 'past',
        label: 'Past tournaments',
        type: 'text',
        hint: 'Optional. "yes" also reads again the names of the tournaments not checked yet, six hours at most. It starts from the largest and goes on from where it stopped.',
      },
    ],
  },
  {
    key: 'verify-decklists',
    label: 'Decklist check',
    job: VerifyDecklists,
    fields: [
      {
        name: 'sample',
        label: 'Lists to check',
        type: 'text',
        placeholder: '30',
        hint: 'Optional. Reads that many stored lists from melee again and compares them against the archive. Writes nothing.',
      },
    ],
  },
]

export function findJobDefinition(key: string): JobDefinition | undefined {
  return JOB_DEFINITIONS.find((definition) => definition.key === key)
}
