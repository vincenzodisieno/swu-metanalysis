/**
 * Where the news comes from.
 *
 * The publisher offers no RSS - /rss, /feed and /rss.xml are all 404 - but the
 * site is a Strapi whose read API answers unauthenticated, on the same host the
 * card catalog is already imported from. Undocumented, so treat every field as
 * optional and every locale as able to fail on its own.
 */
export const OFFICIAL_ARTICLES_API = 'https://admin.starwarsunlimited.com/api/articles'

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
