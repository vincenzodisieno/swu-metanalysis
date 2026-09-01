import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import { RELEASE_FALLBACK_LOCALE, type ReleaseNotes } from '#constants/releases'

/** Discord rejects an embed whose description runs past this. */
const DESCRIPTION_LIMIT = 4096

/** The teal the interface calls `--primary`, so the card matches the site. */
const EMBED_COLOR = 0x14b8a6

export type ReleaseAnnouncement = {
  version: string
  notes: ReleaseNotes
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
  const sections = release.notes[RELEASE_FALLBACK_LOCALE] ?? []
  const description = sections
    .map((section) => `**${section.heading}**\n${section.items.map((i) => `- ${i}`).join('\n')}`)
    .join('\n\n')
    .slice(0, DESCRIPTION_LIMIT)

  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          title: `Versione ${release.version}`,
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
