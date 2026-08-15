import { DateTime } from 'luxon'
import Article from '#models/article'
import ReadManager from '#managers/read_manager'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import transactionService from '#services/transaction_service'
import { ARTICLE_LOCALES, ARTICLE_SITE, OFFICIAL_ARTICLES_API } from '#constants/articles'

type OfficialArticle = {
  id: number
  attributes?: {
    title?: string
    description?: string | null
    slug?: string
    locale?: string
    /** The day the piece is meant to appear, which is the date the site prints. */
    publishOn?: string | null
    publishedAt?: string | null
  }
}

/** One page of the publisher's feed; it caps well above this on its own. */
const PAGE_SIZE = 100

export type ArticleImportResult = {
  locale: string
  imported: number
  /** Left as it was: the feed has the article and nothing about it has changed. */
  unchanged: number
  error?: string
}

export default class ArticleManager extends ReadManager<typeof Article> {
  protected model = Article

  protected modifiers: ModifierMap = {
    locale: { column: 'articles.locale', operators: ['eq', 'in'], sortable: false },
    title: { column: 'articles.title', operators: ['contains'], sortable: false },
    publishedAt: { column: 'articles.published_at', operators: ['gte', 'lte'], sortable: true },
  }

  protected defaultSort: ListSort[] = [{ field: 'publishedAt', direction: 'desc' }]

  /**
   * The publisher's own article feed, mirrored into `articles`.
   *
   * There is no RSS to subscribe to, but the site runs on a Strapi whose read
   * API is public and unauthenticated - the same host the card catalog is
   * already imported from. It is nobody's documented contract, though, so the
   * job around this treats a locale that fails as one locale's worth of news
   * missing rather than as a run that failed.
   */
  async import(
    locales: readonly string[] = ARTICLE_LOCALES,
    onProgress?: (locale: string) => void
  ): Promise<ArticleImportResult[]> {
    const results: ArticleImportResult[] = []

    for (const locale of locales) {
      onProgress?.(locale)
      try {
        results.push(await this.importLocale(locale))
      } catch (error) {
        results.push({
          locale,
          imported: 0,
          unchanged: 0,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    return results
  }

  private async importLocale(locale: string): Promise<ArticleImportResult> {
    const rows = await fetchArticles(locale)
    const trx = transactionService.getTransaction()

    let imported = 0
    let unchanged = 0

    for (const row of rows) {
      const attributes = row.attributes
      const slug = attributes?.slug?.trim()
      const title = attributes?.title?.trim()
      // publishOn is the date the site itself prints; publishedAt is when the
      // CMS let the row out, which can be days earlier for a scheduled piece.
      const published = attributes?.publishOn ?? attributes?.publishedAt
      if (!slug || !title || !published) continue

      const publishedAt = DateTime.fromISO(published)
      if (!publishedAt.isValid) continue

      const existing = await Article.query({ client: trx })
        .where('locale', locale)
        .where('slug', slug)
        .first()

      const values = {
        locale,
        slug,
        title,
        description: attributes?.description?.trim() || null,
        url: articleUrl(locale, slug),
        publishedAt,
      }

      if (
        existing &&
        existing.title === values.title &&
        existing.description === values.description &&
        existing.publishedAt.toMillis() === publishedAt.toMillis()
      ) {
        unchanged += 1
        continue
      }

      await Article.updateOrCreate({ locale, slug }, values, { client: trx })
      imported += 1
    }

    return { locale, imported, unchanged }
  }
}

/** The address a reader opens, which is not the address the feed is read from. */
function articleUrl(locale: string, slug: string): string {
  return locale === 'en'
    ? `${ARTICLE_SITE}/articles/${slug}`
    : `${ARTICLE_SITE}/${locale}/articles/${slug}`
}

async function fetchArticles(locale: string): Promise<OfficialArticle[]> {
  const rows: OfficialArticle[] = []

  for (let page = 1; ; page += 1) {
    // Ordered by id, not by date: paging a feed that is free to answer two
    // pages from two different orderings returns some rows twice and skips
    // others. The same reason the card import sorts this way.
    const query = new URLSearchParams({
      'locale': locale,
      'sort': 'id:asc',
      'pagination[page]': String(page),
      'pagination[pageSize]': String(PAGE_SIZE),
    })

    const response = await fetch(`${OFFICIAL_ARTICLES_API}?${query}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) {
      throw new Error(`the official article feed returned HTTP ${response.status}`)
    }

    const payload = (await response.json()) as {
      data?: OfficialArticle[]
      meta?: { pagination?: { pageCount?: number } }
    }

    rows.push(...(payload.data ?? []))
    if (page >= (payload.meta?.pagination?.pageCount ?? 0)) return rows
  }
}
