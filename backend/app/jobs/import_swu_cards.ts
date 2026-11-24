import { setTimeout } from 'node:timers/promises'
import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import CardManager, { type VariantRow } from '#managers/card_manager'
import transactionService from '#services/transaction_service'
import {
  CARD_BASE_LOCALE,
  CARD_LOCALES,
  isCardLocale,
  SWUDB_ONLY_SETS,
  type CardLocale,
} from '#constants/cards'

type ImportSwuCardsPayload = {
  /** Comma-separated set codes; defaults to every set swu-db publishes. */
  sets?: string
  /**
   * Comma-separated languages to lay over the catalog; defaults to all of them.
   * `en` is the catalog itself and is skipped wherever it appears.
   */
  locales?: string
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Two more goes at a set that failed, spaced out; see the loop below. */
const ATTEMPTS_PER_SET = 3
const RETRY_PAUSE_MS = 2_000

export default class ImportSwuCards extends BaseJob<ImportSwuCardsPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 1,
  }

  async perform() {
    const manager = new CardManager()
    /*
     * The whole published list, expansions and promos alike, so a new promo set
     * appears in the catalog without anyone editing a constant. Which of them
     * count as expansions is decided in SET_IN_ORDER, and only that decides
     * what a decklist name can resolve to.
     */
    const catalog = await manager.catalogSets()
    const requested = this.resolveSets()
    const targets = requested ? catalog.filter((set) => requested.includes(set.code)) : catalog
    const sets = targets.map((set) => set.code)

    let imported = 0
    /*
     * Printings whose card lives in another expansion - which is every promo.
     * They cannot be attached while their expansion is being read, because the
     * card may not be imported yet, so they wait for the end of the run.
     */
    const deferred: VariantRow[] = []
    const failed: { set: string; reason: string; mainSet: boolean }[] = []
    const failedTranslations: { set: string; locale: string; reason: string }[] = []
    const locales = this.resolveLocales()
    let translated = 0
    const bySet: { set: string; imported: number; skipped: number; cards: string[] }[] = []

    for (const [index, target] of targets.entries()) {
      const set = target.code
      this.report({
        status: 'running',
        progress: Math.round((index / sets.length) * 100),
        message: `importing set ${set} (${index + 1}/${sets.length})`,
      })

      /*
       * Retried, because swu-db is slow rather than reliable: a full run makes
       * thirty-eight requests and the big expansions take upwards of ten
       * seconds each, so one of them timing out is ordinary. Left unretried it
       * would leave an expansion out of the catalog, and every decklist naming
       * its cards unresolved - a quiet, lasting hole from a passing hiccup.
       */
      let lastError: unknown = null
      for (let attempt = 1; attempt <= ATTEMPTS_PER_SET; attempt += 1) {
        // A set per transaction, so one bad response does not discard the rest.
        const trx = await db.transaction()
        try {
          const result = await transactionService.runWithTrx(trx, () =>
            manager.importSet(set, target)
          )
          await trx.commit()
          imported += result.imported
          deferred.push(...result.deferred)
          bySet.push({
            set,
            imported: result.imported,
            skipped: result.skipped,
            cards: result.cards,
          })
          lastError = null
          break
        } catch (error) {
          await trx.rollback()
          lastError = error
          if (attempt < ATTEMPTS_PER_SET) await setTimeout(RETRY_PAUSE_MS * attempt)
        }
      }

      if (lastError) {
        failed.push({ set, reason: errorMessage(lastError), mainSet: target.mainSet })
        console.error(`Failed to import set ${set}: ${errorMessage(lastError)}`)
        // No point translating a set whose cards are not in: every row would
        // find no card to attach to.
        continue
      }

      /*
       * The translations, after the cards of that set are committed.
       *
       * A language that fails is a set that reads in English, which is what it
       * did before this ran - so it is counted and stepped over rather than
       * failing the set, which would also throw away the cards just imported.
       */
      for (const locale of locales) {
        const trx = await db.transaction()
        try {
          translated += await transactionService.runWithTrx(trx, () =>
            manager.importSetTranslations(set, locale, target.name ?? null)
          )
          await trx.commit()
        } catch (error) {
          await trx.rollback()
          failedTranslations.push({ set, locale, reason: errorMessage(error) })
        }
      }
    }

    const printings = await this.inTransaction(() => manager.importVariants(deferred))

    /*
     * The promo sets the feed has not published yet, from swudb.com, once every
     * expansion is in so their cards have something to be printings of. Never
     * fatal: a set missing from a secondary source is the state the catalog was
     * already in.
     */
    const swudbOnly: { set: string; linked: number; reason?: string }[] = []
    const published = new Set(catalog.map((set) => set.code))

    // A set the feed has caught up with: its own printings replace swudb's.
    const caughtUp = Object.keys(SWUDB_ONLY_SETS).filter((code) => published.has(code))
    const retired = await this.inTransaction(() => manager.retireSwudbPrintings(caughtUp))

    for (const code of Object.keys(SWUDB_ONLY_SETS)) {
      if (published.has(code) || (requested && !requested.includes(code))) continue
      try {
        const rows = await this.inTransaction(() => manager.swudbOnlyVariants(code))
        const linked = await this.inTransaction(() => manager.importVariants(rows))
        swudbOnly.push({ set: code, linked: linked.size })
      } catch (error) {
        swudbOnly.push({ set: code, linked: 0, reason: errorMessage(error) })
      }
    }

    // Decklists imported before a card existed - or before the catalog changed
    // source - have a name and no card. Now is when that can be put right.
    const relinked = await this.inTransaction(() => manager.relinkByName())
    const orphaned = deferred.filter((row) => !printings.has(row.cardUid))

    return {
      imported,
      /** Printings attached on the second pass, once every card was in. */
      linkedPrintings: printings.size,
      /** Promo sets read from swudb.com because the feed lacks them; see SWUDB_ONLY_SETS. */
      swudbOnly,
      /** swudb printings handed over to the feed's own, once it published them. */
      retiredSwudbPrintings: retired,
      /** Printings whose card is in no expansion we imported. */
      orphanedPrintings: orphaned.length,
      /** Decklist rows and standings re-attached to the catalog by name. */
      relinked,
      /** Rows written into card_translations across every language and set. */
      translated,
      locales,
      failedTranslations,
      /*
       * Kept apart because the two are not the same news. An expansion that did
       * not import leaves every decklist naming its cards unresolved; a token
       * set failing costs nothing anyone reads.
       */
      failedMainSets: failed.filter((entry) => entry.mainSet).map((entry) => entry.set),
      failedCount: failed.length,
      failed,
      sets,
      bySet,
    }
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

  /** Null means "everything the feed lists", which is the normal case. */
  private resolveSets(): string[] | null {
    const requested = this.payload.sets
      ?.split(',')
      .map((set) => set.trim().toUpperCase())
      .filter(Boolean)

    return requested?.length ? requested : null
  }

  /**
   * Which languages to lay over the catalog. English is never one of them: it is
   * the catalog, so asking for it would write every card's own values into a
   * translation row.
   */
  private resolveLocales(): CardLocale[] {
    const requested = this.payload.locales
      ?.split(',')
      .map((locale) => locale.trim().toLowerCase())
      .filter(isCardLocale)

    const chosen = requested?.length ? requested : CARD_LOCALES
    return chosen.filter((locale) => locale !== CARD_BASE_LOCALE)
  }
}
