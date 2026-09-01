/**
 * The languages a release note is written in, and which one answers when the
 * reader's own is missing.
 *
 * The same two the interface is translated into, kept apart from Paraglide's
 * list on purpose: a locale the site can be read in is not automatically a
 * locale someone has written a changelog entry in.
 */
export const RELEASE_LOCALES = ['it', 'en'] as const

export type ReleaseLocale = (typeof RELEASE_LOCALES)[number]

export const RELEASE_FALLBACK_LOCALE: ReleaseLocale = 'it'

/** One `###` block of a changelog entry: "Aggiunto", then its bullets. */
export type ReleaseSection = {
  heading: string
  items: string[]
}

export type ReleaseNotes = Partial<Record<ReleaseLocale, ReleaseSection[]>>
