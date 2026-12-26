import type { IssuedToken } from '#managers/password_reset_manager'
import { siteLanguage } from '#services/site_url'

/** Until when a link works, as a sentence would say it. */
export function validUntil({ expiresAt, locale }: IssuedToken): string {
  const language = siteLanguage(locale)
  const format = language === 'it' ? "d LLLL yyyy 'alle' HH:mm" : "d LLLL yyyy 'at' HH:mm ZZZZ"
  return expiresAt.setLocale(language).toFormat(format)
}
