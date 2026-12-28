import logger from '@adonisjs/core/services/logger'
import type { DateTime } from 'luxon'
import env from '#start/env'
import { siteUrl } from '#services/site_url'
import type { DiscordInteraction } from '#constants/discord'
import type { FeedbackKind } from '#constants/feedback'
import type { DiscordEmbed } from '#managers/discord_bot_manager'
import type { UsageReport } from '#managers/usage_manager'
import { count, dayOfMonth, monthName, percent, points } from '#managers/social/words'
import { RELEASE_LOCALES, type ReleaseLocale, type ReleaseNotes } from '#constants/releases'

/** Discord rejects an embed whose description runs past this. */
const DESCRIPTION_LIMIT = 4096

/** The teal the interface calls `--primary`, so the card matches the site. */
const EMBED_COLOR = 0x14b8a6

/** The red the interface calls `--destructive`: a failure reads as one here too. */
const ALERT_COLOR = 0xe7000b

/** Discord rejects a message carrying more embeds than this. */
export const EMBEDS_PER_MESSAGE = 10

/**
 * One failure's share of a message.
 *
 * Discord caps the text of all the embeds in a message at 6000 characters
 * together, not each, so a full message of ten has to fit in a tenth of that.
 * The run page has the rest; the post only has to say which job and why.
 */
const ALERT_DESCRIPTION_LIMIT = 500
const ALERT_ERROR_LIMIT = 300

/** The server is in English, with one channel in Italian. */
const SERVER_LOCALE: ReleaseLocale = 'en'

/**
 * How each language announces itself in the channel.
 *
 * Emoji here and nowhere in the app: the interface bans them because a glyph
 * that cannot inherit `currentColor` and has no font to fall back on is not an
 * icon. Discord is neither - it renders these with its own font, and a flag is
 * what its readers already scan for to find their language.
 *
 * Kept in this file rather than in #constants/releases, which the frontend
 * imports through `$shared`: a flag is how a Discord post is laid out, not
 * something true about the locale.
 */
const FLAGS: Record<ReleaseLocale, string> = {
  it: '\u{1F1EE}\u{1F1F9}',
  en: '\u{1F1EC}\u{1F1E7}',
}

export type WeeklyAnnouncement = {
  /** The Monday, which is the report's own address. */
  week: string
  /** The Saturday, which is what the post calls the weekend. */
  weekend: string
  tournaments: number
  entries: number
  archetypes: {
    leader: string
    base: string
    metaPercentage: number
    winPercentage: number
    metaDelta: number | null
  }[]
  winner: { playerName: string; leader: string; base: string; players: number } | null
}

export type ReleaseAnnouncement = {
  version: string
  notes: ReleaseNotes
}

export type JobFailureAlert = {
  id: number
  jobName: string
  queue: string
  attempt: number
  error: string | null
  payload: Record<string, unknown> | null
  startedAt: Date | null
  finishedAt: Date | null
}

function clip(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

/**
 * Every language the release was written in, one block each, the server's first:
 * a long release is cut at the end, and what is cut must not be the English.
 *
 * Exported for its test: this is the only part of the announcement that has a
 * right and a wrong answer, the rest being one HTTP call.
 */
export function releaseDescription(notes: ReleaseNotes): string {
  const ordered: ReleaseLocale[] = [
    SERVER_LOCALE,
    ...RELEASE_LOCALES.filter((locale) => locale !== SERVER_LOCALE),
  ]

  return ordered
    .flatMap((locale) => {
      const sections = notes[locale]
      // A version nobody has translated yet contributes nothing rather than an
      // empty flag with silence under it.
      if (!sections?.length) return []

      const body = sections
        .map(
          (section) =>
            `**${section.heading}**\n${section.items.map((item) => `- ${item}`).join('\n')}`
        )
        .join('\n\n')

      return [`${FLAGS[locale]}\n${body}`]
    })
    .join('\n\n')
    .slice(0, DESCRIPTION_LIMIT)
}

/**
 * Posts a release to the community channel, or does nothing.
 *
 * A missing webhook is a configuration this app is expected to run in - a
 * developer machine, a fork, the moment before the URL is put in the store -
 * not an error, so an unannounced release still records itself as published.
 */
export async function announceRelease(release: ReleaseAnnouncement): Promise<boolean> {
  const webhook = env.get('DISCORD_RELEASE_WEBHOOK_URL')
  if (!webhook) return false

  const site = env.get('FRONTEND_URL') ?? env.get('APP_URL')
  const description = releaseDescription(release.notes)

  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          // Just the number: the flags below say which language is which, and a
          // title in one of the two would pick a side before the reader gets to
          // choose.
          title: `v${release.version}`,
          url: site,
          description: description || 'No notes for this version.',
          color: EMBED_COLOR,
        },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new Error(`Discord refused the release announcement: HTTP ${response.status}`)
  }

  logger.info({ version: release.version }, 'announced the release on Discord')
  return true
}

/**
 * The top of the week, in the shape a Discord embed reads well in.
 *
 * Three decks, not twelve: the post is a reason to open the page, and a post
 * that contains the whole report is a reason not to. Exported for its test,
 * like `releaseDescription` and for the same reason - the text is the only part
 * of this with a right and a wrong answer.
 */
export function weeklyDescription(report: WeeklyAnnouncement): string {
  const lines: string[] = []

  lines.push(`**${count(report.tournaments)}** tournaments · **${count(report.entries)}** entries`)

  if (report.winner) {
    lines.push(
      `\nWinner of the biggest event: **${report.winner.playerName}** with ` +
        `${report.winner.leader} · ${report.winner.base} (${count(report.winner.players)} players)`
    )
  }

  const top = report.archetypes.slice(0, 3)
  if (top.length > 0) {
    lines.push('')
    for (const [index, deck] of top.entries()) {
      // The change is the point of the line; a share on its own is what the
      // standings already say.
      const move = deck.metaDelta === null ? 'new' : points(deck.metaDelta)
      lines.push(
        `${index + 1}. **${deck.leader} · ${deck.base}** — ` +
          `${percent(deck.metaPercentage)} of the field (${move}), ` +
          `${percent(deck.winPercentage)} win rate`
      )
    }
  }

  return lines.join('\n').slice(0, DESCRIPTION_LIMIT)
}

/**
 * Posts the week to the community channel, or does nothing.
 *
 * Silent without a webhook, exactly like the release announcement: a fork or a
 * developer machine runs the same job and should not fail on a channel it was
 * never given.
 */
export async function announceWeekly(report: WeeklyAnnouncement): Promise<boolean> {
  const webhook = env.get('DISCORD_WEEKLY_WEBHOOK_URL')
  if (!webhook) return false

  const site = env.get('FRONTEND_URL') ?? env.get('APP_URL')

  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          title: `The weekend of ${monthName(report.weekend)} ${dayOfMonth(report.weekend)}`,
          url: site ? `${site.replace(/\/$/, '')}/weekly/${report.week}` : undefined,
          description: weeklyDescription(report),
          color: EMBED_COLOR,
        },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new Error(`Discord refused the weekly report: HTTP ${response.status}`)
  }

  logger.info({ week: report.week }, 'announced the week on Discord')
  return true
}

/**
 * A failed run as one embed of the admin post.
 *
 * Exported for its test, like the other two: the budget is the part that can be
 * wrong, because a message Discord refuses for length is an alert nobody gets.
 */
export function jobFailureEmbed(run: JobFailureAlert, site?: string) {
  // A fence inside the error would close the block early and spill the rest
  // of the message into it.
  const error = clip(
    (run.error ?? 'No error was recorded.').replaceAll('```', "'''"),
    ALERT_ERROR_LIMIT
  )

  // Discord renders `<t:…>` in the reader's own clock, which a server-side
  // date string could only guess at.
  const facts = [`tentativo ${run.attempt}`, `coda \`${run.queue}\``]
  if (run.startedAt) facts.push(`avviato <t:${Math.floor(run.startedAt.getTime() / 1000)}:t>`)

  let description = ['```', error, '```', facts.join(' · ')].join('\n')

  // Whatever room is left, and clipped inside its own quotes: cutting the whole
  // description instead would leave a backtick open.
  const room = ALERT_DESCRIPTION_LIMIT - description.length - 3
  if (run.payload && Object.keys(run.payload).length > 0 && room > 0) {
    description += `\n\`${clip(JSON.stringify(run.payload).replaceAll('`', "'"), room)}\``
  }

  return {
    title: `${run.jobName} non è riuscito`,
    url: site ? `${site.replace(/\/$/, '')}/jobs/${run.id}` : undefined,
    description,
    color: ALERT_COLOR,
    timestamp: run.finishedAt?.toISOString(),
  }
}

/**
 * Posts up to EMBEDS_PER_MESSAGE failed runs to the admin channel, or does
 * nothing without a webhook - the same silence as the other two, for the same
 * reasons.
 */
export async function announceJobFailures(runs: JobFailureAlert[]): Promise<boolean> {
  const webhook = env.get('DISCORD_ADMIN_WEBHOOK_URL')
  if (!webhook || runs.length === 0) return false

  const site = env.get('FRONTEND_URL') ?? env.get('APP_URL')

  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: runs.slice(0, EMBEDS_PER_MESSAGE).map((run) => jobFailureEmbed(run, site)),
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new Error(`Discord refused the job failure alert: HTTP ${response.status}`)
  }

  logger.info({ runs: runs.map((run) => run.id) }, 'posted failed jobs to Discord')
  return true
}

/** Last night left no copy of the database; `last` is the newest there is, if any. */
export type MissingBackup = { last: DateTime | null }

export type SiteReport = {
  errors: {
    source: string
    message: string
    route: string | null
    occurrences: number
  }[]
  missingBackup: MissingBackup | null
  /** Only on the days the visits are worth a line. */
  usage: UsageReport | null
}

/** The rest is on the page: a post is a reason to open it, not a replacement. */
const ERRORS_IN_A_POST = 8
const SITE_ERROR_LIMIT = 200

const SOURCE_NAMES: Record<string, string> = {
  browser: 'nel browser',
  render: 'nel disegnare la pagina',
  api: "nell'API",
}

/** Exported for its test, like the other texts of this file. */
export function siteReportDescription({ errors, missingBackup, usage }: SiteReport): string {
  const lines: string[] = []

  if (missingBackup) {
    const last = missingBackup.last?.setZone('Europe/Rome').setLocale('it').toFormat('d MMMM')
    lines.push(
      `**Stanotte il database non è stato copiato**: ` +
        (last ? `l'ultima copia è del ${last}` : 'non ne esiste nessuna copia')
    )
  }

  if (errors.length > 0) {
    if (lines.length > 0) lines.push('')
    lines.push(`**${errors.length === 1 ? 'Un errore nuovo' : `${errors.length} errori nuovi`}**`)
    for (const error of errors.slice(0, ERRORS_IN_A_POST)) {
      const where = [SOURCE_NAMES[error.source] ?? error.source, error.route].filter(Boolean)
      const message = clip(error.message.replaceAll('`', "'"), SITE_ERROR_LIMIT)
      const times = error.occurrences === 1 ? 'una volta' : `${error.occurrences} volte`
      lines.push(`- \`${message}\` · ${where.join(', ')} · ${times}`)
    }
    if (errors.length > ERRORS_IN_A_POST) {
      lines.push(`- e altri ${errors.length - ERRORS_IN_A_POST}`)
    }
  }

  if (usage) {
    const { totals, previous, pages } = usage
    if (lines.length > 0) lines.push('')
    lines.push(
      `**Ultimi sette giorni**: ${totals.visitors} visite (${previous.visitors} la settimana prima), ` +
        `${totals.views} pagine aperte, ${totals.phone}% da telefono`
    )
    if (pages.length > 0) {
      const most = pages.slice(0, 5).map((page) => `\`${page.route}\` ${page.visitors}`)
      lines.push(`Le pagine più viste: ${most.join(' · ')}`)
    }
  }

  return lines.join('\n').slice(0, DESCRIPTION_LIMIT)
}

/** Posts the morning report to the admin channel, or does nothing: no channel, no news. */
export async function announceSiteReport(report: SiteReport): Promise<boolean> {
  const webhook = env.get('DISCORD_ADMIN_WEBHOOK_URL')
  const description = siteReportDescription(report)
  if (!webhook || description === '') return false

  const site = env.get('FRONTEND_URL') ?? env.get('APP_URL')
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          title: 'Come sta il sito',
          url: site ? `${site.replace(/\/$/, '')}/usage` : undefined,
          description,
          color: report.errors.length > 0 || report.missingBackup ? ALERT_COLOR : EMBED_COLOR,
        },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new Error(`Discord refused the site report: HTTP ${response.status}`)
  }
  return true
}

export type FeedbackAnnouncement = { kind: FeedbackKind; message: string; path: string | null }

/** The Italian of whoever reads the admin channel. */
const FEEDBACK_TITLES: Record<FeedbackKind, string> = {
  bug: 'Un lettore segnala un problema',
  idea: 'Un lettore propone un miglioramento',
}
const FEEDBACK_LIMIT = 1500

/**
 * What a reader wrote, in the admin channel, or nothing without one.
 *
 * Written by a stranger, so it may mention nobody: an `@everyone` in it stays text. Who
 * wrote it is on the site only.
 */
export async function announceFeedback(feedback: FeedbackAnnouncement): Promise<boolean> {
  const webhook = env.get('DISCORD_ADMIN_WEBHOOK_URL')
  if (!webhook) return false

  const from = feedback.path ? `\n\nDalla pagina \`${feedback.path.replaceAll('`', "'")}\`` : ''
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: FEEDBACK_TITLES[feedback.kind],
          url: siteUrl('/feedback', 'it'),
          description: clip(feedback.message, FEEDBACK_LIMIT) + from,
          color: feedback.kind === 'bug' ? ALERT_COLOR : EMBED_COLOR,
        },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) throw new Error(`Discord refused the feedback: HTTP ${response.status}`)
  return true
}

/** Fills in the message a command left waiting; see DiscordController. */
export async function completeDiscordReply(
  interaction: Pick<DiscordInteraction, 'application_id' | 'token'>,
  embed: DiscordEmbed
): Promise<void> {
  const { application_id: application, token } = interaction
  const response = await fetch(
    `https://discord.com/api/v10/webhooks/${application}/${token}/messages/@original`,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [embed] }),
      signal: AbortSignal.timeout(15_000),
    }
  )
  if (!response.ok) throw new Error(`Discord refused the answer: HTTP ${response.status}`)
}
