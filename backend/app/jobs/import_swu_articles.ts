import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import ArticleManager, { type ArticleImportResult } from '#managers/article_manager'
import transactionService from '#services/transaction_service'
import { ARTICLE_LOCALES } from '#constants/articles'

type ImportSwuArticlesPayload = {
  /** Comma-separated locales; defaults to the ones the app is written in. */
  locales?: string
}

/**
 * The publisher's news, mirrored so the app can show it.
 *
 * Meant to be scheduled daily. Idempotent: a row is keyed on locale and slug
 * and only rewritten when something about it changed, so a second run the same
 * day writes nothing.
 *
 * A locale that fails is reported and the run carries on: a day without Italian news is
 * not worth failing the English one over. Every locale failing is another matter - the feed
 * itself is gone - and the run fails, or nobody hears of it: when the site moved, this job
 * reported success for eleven days while bringing nothing in.
 */
export default class ImportSwuArticles extends BaseJob<ImportSwuArticlesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const manager = new ArticleManager()
    const locales = this.resolveLocales()

    const results: ArticleImportResult[] = []
    for (const [index, locale] of locales.entries()) {
      this.report({
        status: 'running',
        progress: Math.round((index / locales.length) * 100),
        message: `importing ${locale} articles (${index + 1}/${locales.length})`,
      })

      // A locale per transaction, so one bad response does not discard the
      // language that imported cleanly before it.
      const [result] = await this.inTransaction(() => manager.import([locale]))
      results.push(result)
    }

    const imported = results.reduce((sum, result) => sum + result.imported, 0)
    const failed = results.filter((result) => result.error)
    if (failed.length === results.length) {
      throw new Error(`No news could be read: ${failed[0]?.error}`)
    }

    return {
      imported,
      unchanged: results.reduce((sum, result) => sum + result.unchanged, 0),
      byLocale: results,
      ...(failed.length > 0 ? { failed: failed.map((result) => result.locale) } : {}),
    }
  }

  private resolveLocales(): string[] {
    const requested = this.payload.locales
      ?.split(',')
      .map((locale) => locale.trim())
      .filter(Boolean)

    return requested && requested.length > 0 ? requested : [...ARTICLE_LOCALES]
  }

  /** A job runs outside a request, so nothing has opened one; see transaction_service. */
  private async inTransaction<T>(work: () => Promise<T>): Promise<T> {
    const trx = await db.transaction()
    try {
      const result = await transactionService.runWithTrx(trx, work)
      await trx.commit()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
