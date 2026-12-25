import app from '@adonisjs/core/services/app'

export type StoredResponse = {
  /**
   * Already serialised, so serving it again costs no work at all, and held as
   * bytes rather than a string: a Buffer lives outside the JavaScript heap, which
   * Node sizes at about half the container's memory, so a full cache leaves the
   * heap to the requests that build their answers in it.
   */
  body: Buffer
  storedAt: number
}

/**
 * How long an answer is trusted when nothing has said the data changed.
 *
 * Imports and saves empty the cache themselves (see the job events listener and
 * the transaction middleware). This is for what neither of them sees: an ace
 * command or a fix run by hand in the database shows up within a quarter of an
 * hour instead of staying hidden until the next import.
 */
const MAX_AGE_MS = 15 * 60_000

/** The API runs in 768 MB; the cache stays a small part of it. */
const MAX_TOTAL_BYTES = 64 * 1024 * 1024

/**
 * One answer bigger than this would push out too many others to be worth keeping.
 * The matchup matrix of a whole set is the largest, past 11 MB, and also the
 * slowest to compute, so the limit sits above it.
 */
const MAX_ENTRY_BYTES = 16 * 1024 * 1024

/**
 * How many intermediate results are kept: each holds every pair of decks in its
 * scope, a few megabytes for a whole set.
 */
const MAX_REMEMBERED = 12

/**
 * The public answers the API has already computed, kept in the web process.
 *
 * The data behind them changes when an import finishes or someone saves an edit,
 * not between one visitor and the next, while computing them reads every match in
 * the archive. Nothing in front of the API reuses them: the pages are rendered by
 * the SvelteKit server, which calls the API directly and ignores Cache-Control,
 * and there is no proxy cache. So without this, every visit recomputed the same
 * numbers.
 *
 * Off under tests, which change data between two identical requests and expect
 * to see the change; a test that is about the cache turns it on.
 */
export class ResponseCache {
  enabled = !app.inTest

  #entries = new Map<string, StoredResponse>()
  #pending = new Map<string, Promise<StoredResponse | null>>()
  #bytes = 0
  #generation = 0
  #remembered = new Map<string, { result: Promise<unknown>; at: number }>()

  get(key: string, now = Date.now()): StoredResponse | null {
    const stored = this.#entries.get(key)
    if (!stored) return null

    if (now - stored.storedAt > MAX_AGE_MS) {
      this.#forget(key)
      return null
    }

    // Moved to the end, so the map stays ordered from least to most recently read:
    // eviction starts from the front.
    this.#entries.delete(key)
    this.#entries.set(key, stored)
    return stored
  }

  /**
   * The answer another request is computing for the same key, once it has it.
   *
   * Opening a page sends several requests at once, and a crowd arriving after an
   * import asks the same questions together; without this each of them would run
   * the same heavy queries side by side. Null when nobody is computing it, or
   * when the computation failed: the caller then computes it itself.
   */
  async waitFor(key: string): Promise<StoredResponse | null> {
    const pending = this.#pending.get(key)
    if (!pending) return null

    try {
      return await pending
    } catch {
      return null
    }
  }

  /**
   * Computes an answer and keeps it, unless the data changed while it ran: an
   * answer read before an import finished must not outlive the import.
   */
  async fill(key: string, compute: () => Promise<StoredResponse | null>): Promise<void> {
    const generation = this.#generation
    const pending = compute()
    this.#pending.set(key, pending)

    try {
      const stored = await pending
      if (stored && generation === this.#generation) this.#store(key, stored)
    } finally {
      if (this.#pending.get(key) === pending) this.#pending.delete(key)
    }
  }

  /**
   * A result several answers are built from, computed once for all of them.
   *
   * The standings of a scope are read by the ranking, the matrix, a deck's page and
   * the prepare page, each under an address of its own: without this, opening one
   * deck ranked the whole field three times. What is returned is shared, so a caller
   * must not change it.
   */
  async remember<T>(key: string, compute: () => Promise<T>, now = Date.now()): Promise<T> {
    if (!this.enabled) return compute()

    const known = this.#remembered.get(key)
    if (known && now - known.at <= MAX_AGE_MS) {
      try {
        return (await known.result) as T
      } catch {
        // It failed inside another request, whose transaction may be the reason.
        return compute()
      }
    }

    const result = compute()
    this.#remembered.set(key, { result, at: now })
    for (const oldest of this.#remembered.keys()) {
      if (this.#remembered.size <= MAX_REMEMBERED) break
      this.#remembered.delete(oldest)
    }

    try {
      return await result
    } catch (error) {
      if (this.#remembered.get(key)?.result === result) this.#remembered.delete(key)
      throw error
    }
  }

  clear() {
    this.#entries.clear()
    this.#remembered.clear()
    this.#bytes = 0
    this.#generation += 1
  }

  #store(key: string, stored: StoredResponse) {
    if (stored.body.byteLength > MAX_ENTRY_BYTES) return

    this.#forget(key)
    this.#entries.set(key, stored)
    this.#bytes += stored.body.byteLength

    for (const oldest of this.#entries.keys()) {
      if (this.#bytes <= MAX_TOTAL_BYTES) break
      this.#forget(oldest)
    }
  }

  #forget(key: string) {
    const stored = this.#entries.get(key)
    if (!stored) return

    this.#entries.delete(key)
    this.#bytes -= stored.body.byteLength
  }
}

export default new ResponseCache()
