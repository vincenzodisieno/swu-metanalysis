import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import env from '#start/env'
import { PAGE_VIEW } from '#constants/usage'
import responseCache, { type Question } from '#services/response_cache_service'

/**
 * Computes the public answers before anybody asks for them.
 *
 * The site has few readers a day, so with a plain cache nearly every one of them was the
 * first after something had emptied it, and waited five seconds for a ranking. Two kinds
 * of work, one at a time so that they never compete with the reader who is there:
 *
 * - an answer already kept is asked again, through this same API, and replaces the old one;
 * - after a start nothing is kept, so the pages people open most are asked of the site,
 *   which asks the API exactly what it would for a reader.
 */
class CacheRefresher {
  /** Known to this process alone, or anybody could have the cache bypassed. */
  #secret = randomUUID()
  #questions = new Map<string, Question>()
  #running = false

  /** Whether this request comes from here, and so must be computed and not looked up. */
  isRefreshing(ctx: HttpContext): boolean {
    return ctx.request.header(REFRESH_HEADER) === this.#secret
  }

  refresh(questions: Question[]) {
    if (!responseCache.enabled) return
    for (const question of questions) {
      this.#questions.set(`${question.locale} ${question.url}`, question)
    }
    this.#run(() => this.#askAgain())
  }

  /** The data has changed: what is kept is redone, or the usual pages if nothing is. */
  refreshAll() {
    if (!responseCache.enabled) return
    const asked = responseCache.recentQuestions()
    responseCache.outdate()

    if (asked.length > 0) this.refresh(asked)
    else this.#run(() => this.#openUsualPages())
  }

  async #run(work: () => Promise<void>) {
    if (this.#running) return
    this.#running = true
    try {
      // Imports end in clusters, and a server that has just started is not listening yet.
      await pause(SETTLE_MS, undefined, { ref: false })
      if (!responseCache.enabled) return
      await work()
      await this.#askAgain()
    } catch (error) {
      logger.warn({ err: error }, 'could not refresh the public answers')
    } finally {
      this.#running = false
    }
  }

  async #askAgain() {
    for (;;) {
      const next = this.#questions.entries().next()
      if (next.done) return

      const [key, question] = next.value
      this.#questions.delete(key)
      await open(`http://${LOCAL_HOST}:${env.get('PORT')}${question.url}`, {
        'x-locale': question.locale,
        [REFRESH_HEADER]: this.#secret,
      })
    }
  }

  async #openUsualPages() {
    const site = env.get('FRONTEND_URL')
    if (!site) return
    for (const path of await usualPages()) {
      for (const language of ['', ITALIAN_PAGES]) await open(`${site}${language}${path}`)
    }
  }
}

/** The pages opened most in the last month, after the ones everybody starts from. */
async function usualPages(): Promise<string[]> {
  const opened = await db
    .from('usage_events')
    .where('name', PAGE_VIEW)
    .whereNot('audience', 'admin')
    .whereRaw(`created_at > now() - interval '30 days'`)
    .whereNotNull('path')
    .groupBy('path')
    .orderByRaw('count(*) desc')
    .limit(MAX_PAGES)
    .select('path')

  const paths = [...FIRST_PAGES]
  for (const { path } of opened as { path: string }[]) {
    const isItalian = path === ITALIAN_PAGES || path.startsWith(`${ITALIAN_PAGES}/`)
    paths.push(isItalian ? path.slice(ITALIAN_PAGES.length) || '/' : path)
  }
  return [...new Set(paths)].slice(0, MAX_PAGES)
}

/** One that fails is a page computed when somebody asks for it, as before. */
async function open(url: string, headers: Record<string, string> = {}) {
  try {
    const response = await fetch(url, {
      headers: { ...headers, 'user-agent': 'metanalysis-refresh-bot' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    await response.arrayBuffer()
  } catch (error) {
    if (!app.isTerminating) logger.debug({ err: error, url }, 'could not refresh an answer')
  }
}

const REFRESH_HEADER = 'x-refresh-answer'
const SETTLE_MS = 5_000
const TIMEOUT_MS = 60_000
const MAX_PAGES = 20
/** The site's English pages have no prefix. */
const ITALIAN_PAGES = '/it'
const LOCAL_HOST = 'localhost'
const FIRST_PAGES = [
  '/',
  '/meta',
  '/matchups',
  '/meta/prepare',
  '/meta/trend',
  '/tournaments',
  '/cards',
]

export default new CacheRefresher()
