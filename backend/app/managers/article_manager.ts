import { DateTime } from 'luxon'
import Article from '#models/article'
import ReadManager from '#managers/read_manager'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import transactionService from '#services/transaction_service'
import { readOfficial } from '#services/official_api'
import { ARTICLE_LOCALES, ARTICLE_SITE } from '#constants/articles'

type OfficialArticle = {
  title?: string | null
  excerpt?: string | null
  slug?: string | null
  publishedAt?: string | null
}

type NewsPage = { docs?: OfficialArticle[]; totalPages?: number }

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
   * There is no RSS to subscribe to, so the site's own feed is read. The job around
   * this treats a locale that fails as one locale's worth of news missing, and only
   * every locale failing as a run that failed.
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
    const articles = await fetchArticles(locale)
    const trx = transactionService.getTransaction()

    const known = await Article.query({ client: trx }).where('locale', locale)
    const bySlug = new Map(known.map((article) => [article.slug, article]))
    // By title too, for the ones whose address the feed no longer has: the site renamed
    // many when it moved, and the same piece would come in twice.
    const published = new Set(articles.map((article) => article.slug?.trim()))
    const renamed = known.filter((article) => !published.has(article.slug))
    const byTitle = new Map(renamed.map((article) => [article.title, article]))

    let imported = 0
    let unchanged = 0

    for (const article of articles) {
      const slug = article.slug?.trim()
      const title = article.title?.trim()
      const feedDate = DateTime.fromISO(article.publishedAt ?? '')
      if (!slug || !title || !feedDate.isValid) continue

      const existing = bySlug.get(slug) ?? byTitle.get(title)
      byTitle.delete(title)
      const row = existing ?? new Article().useTransaction(trx)
      row.merge({
        locale,
        slug,
        title,
        description: withoutMarkdown(article.excerpt),
        url: articleUrl(locale, slug),
        // The move re-dated some articles, so a known one keeps the day it came out.
        publishedAt: existing?.publishedAt ?? feedDate,
      })

      if (existing && !row.$isDirty) {
        unchanged += 1
        continue
      }
      await row.save()
      imported += 1
    }

    return { locale, imported, unchanged }
  }
}

/** The address a reader opens, which is not the address the feed is read from. */
function articleUrl(locale: string, slug: string): string {
  const language = locale === 'en' ? '' : `/${locale}`
  return `${ARTICLE_SITE}${language}/news/${slug}`
}

/** Some excerpts arrive with their emphasis still written as asterisks. */
function withoutMarkdown(excerpt: string | null | undefined): string | null {
  return excerpt?.replace(/\*+/g, '').trim() || null
}

async function fetchArticles(locale: string): Promise<OfficialArticle[]> {
  const articles: OfficialArticle[] = []

  for (let page = 1; ; page += 1) {
    const answer = await readOfficial<NewsPage>('news', {
      locale,
      sort: 'createdAt',
      limit: String(PAGE_SIZE),
      page: String(page),
    })
    articles.push(...(answer.docs ?? []))
    if (page >= (answer.totalPages ?? 0)) return articles
  }
}
