export const ARTICLE_SITE = 'https://starwarsunlimited.com'

/**
 * The languages worth mirroring: the two the app itself is written in.
 *
 * The feed also carries de, fr and es, and importing them would cost nothing
 * but rows - but nothing in the app could show them, and a news page that
 * silently holds articles nobody can reach is a table that lies about how much
 * news there is.
 */
export const ARTICLE_LOCALES = ['en', 'it'] as const

export type ArticleLocale = (typeof ARTICLE_LOCALES)[number]
