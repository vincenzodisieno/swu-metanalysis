import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import {
  RELEASE_FALLBACK_LOCALE,
  RELEASE_LOCALES,
  type ReleaseLocale,
  type ReleaseNotes,
} from '#constants/releases'

/** Discord rejects an embed whose description runs past this. */
const DESCRIPTION_LIMIT = 4096

/** The teal the interface calls `--primary`, so the card matches the site. */
const EMBED_COLOR = 0x14b8a6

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

export type ReleaseAnnouncement = {
  version: string
  notes: ReleaseNotes
}

/**
 * Every language the release was written in, one block each, primary first.
 *
 * Exported for its test: this is the only part of the announcement that has a
 * right and a wrong answer, the rest being one HTTP call.
 */
export function releaseDescription(notes: ReleaseNotes): string {
  // Primary first, then the rest in declaration order, so the block a reader
  // expects on top does not move between releases.
  const ordered: ReleaseLocale[] = [
    RELEASE_FALLBACK_LOCALE,
    ...RELEASE_LOCALES.filter((locale) => locale !== RELEASE_FALLBACK_LOCALE),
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
          description: description || 'Nessuna nota per questa versione.',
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
