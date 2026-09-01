import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import {
  RELEASE_FALLBACK_LOCALE,
  RELEASE_LOCALES,
  type ReleaseLocale,
  type ReleaseNotes,
  type ReleaseSection,
} from '#constants/releases'

export type ChangelogEntry = {
  version: string
  /** `YYYY-MM-DD`, straight from the heading: a release date is a calendar day. */
  releasedOn: string
  notes: ReleaseNotes
}

const VERSION_HEADING = /^##\s+\[(\d+\.\d+\.\d+)\]\s*-\s*(\d{4}-\d{2}-\d{2})\s*$/
const SECTION_HEADING = /^###\s+(.+?)\s*$/
const BULLET = /^[-*]\s+(.+?)\s*$/

/**
 * The changelog files, read from disk rather than from the database.
 *
 * They sit at the repository root, which is one directory above the app root in
 * development and two above it in a build - `bin/console.js` roots the app at
 * `build/`. Both are tried rather than picking by NODE_ENV, so a test or a
 * one-off script run from anywhere finds the same file the deploy will.
 */
async function readChangelog(locale: ReleaseLocale): Promise<string | null> {
  for (const prefix of ['../', '../../']) {
    try {
      return await readFile(app.makePath(`${prefix}CHANGELOG.${locale}.md`), 'utf-8')
    } catch {
      continue
    }
  }
  return null
}

function parse(markdown: string): Map<string, { releasedOn: string; sections: ReleaseSection[] }> {
  const entries = new Map<string, { releasedOn: string; sections: ReleaseSection[] }>()
  let current: { releasedOn: string; sections: ReleaseSection[] } | null = null
  let section: ReleaseSection | null = null

  for (const line of markdown.split('\n')) {
    const version = VERSION_HEADING.exec(line)
    if (version) {
      current = { releasedOn: version[2], sections: [] }
      section = null
      entries.set(version[1], current)
      continue
    }
    if (!current) continue

    const heading = SECTION_HEADING.exec(line)
    if (heading) {
      section = { heading: heading[1], items: [] }
      current.sections.push(section)
      continue
    }

    const bullet = BULLET.exec(line)
    if (bullet && section) {
      section.items.push(bullet[1])
      continue
    }

    // A bullet wrapped onto the next line, which is how a long entry is written
    // and how prettier reflows one. Joined back rather than dropped, or half the
    // sentence reaches the reader.
    if (section && /^\s+\S/.test(line) && section.items.length > 0) {
      section.items[section.items.length - 1] += ` ${line.trim()}`
    }
  }

  return entries
}

/**
 * Every version the changelog describes, newest first.
 *
 * The fallback locale decides which versions exist and when each was released:
 * a translation that is behind contributes the languages it has and nothing
 * else, instead of publishing a version the primary file has not announced.
 */
export async function readReleases(): Promise<ChangelogEntry[]> {
  const parsed = new Map<ReleaseLocale, ReturnType<typeof parse>>()

  for (const locale of RELEASE_LOCALES) {
    const markdown = await readChangelog(locale)
    if (markdown) parsed.set(locale, parse(markdown))
  }

  const primary = parsed.get(RELEASE_FALLBACK_LOCALE)
  if (!primary) {
    throw new Error(`CHANGELOG.${RELEASE_FALLBACK_LOCALE}.md was not found next to the repository`)
  }

  const entries: ChangelogEntry[] = []

  for (const [version, entry] of primary) {
    const notes: ReleaseNotes = {}
    for (const [locale, versions] of parsed) {
      const sections = versions.get(version)?.sections
      if (sections?.length) notes[locale] = sections
    }

    entries.push({ version, releasedOn: entry.releasedOn, notes })
  }

  return entries.sort((a, b) => compareVersions(b.version, a.version))
}

export function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)

  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index]
  }
  return 0
}
