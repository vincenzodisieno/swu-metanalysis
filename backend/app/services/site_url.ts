import env from '#start/env'
import type { CardLocale } from '#constants/cards'

/** The languages the site and its mails are written in; the catalog knows more of them. */
export type SiteLanguage = 'it' | 'en'

export const siteLanguage = (locale: CardLocale): SiteLanguage => (locale === 'it' ? 'it' : 'en')

/**
 * A page of the site, in the reader's language. English has the bare address and
 * Italian its own prefix, so a link written without it opens the page in English.
 */
export function siteUrl(path: string, locale: CardLocale): string {
  const site = (env.get('FRONTEND_URL') ?? env.get('APP_URL')).replace(/\/+$/, '')
  const prefix = siteLanguage(locale) === 'it' ? '/it' : ''
  return `${site}${prefix}${path}`
}

/** The API under the site's own address, which is what a mail program is told to call. */
export function apiUrl(path: string): string {
  return (env.get('FRONTEND_URL') ?? env.get('APP_URL')).replace(/\/+$/, '') + path
}
