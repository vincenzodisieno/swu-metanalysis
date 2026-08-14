import { DateTime } from 'luxon'
import { DISPLAY_CURRENCY, RATE_BASE } from '#constants/prices'

/**
 * Frankfurter republishes the European Central Bank's daily reference rates.
 * Free, no key, and the rate a European reader is used to seeing quoted.
 */
const FRANKFURTER = 'https://api.frankfurter.dev/v1'

/**
 * Today's rate, held in memory for the day.
 *
 * Deliberately not a table. Every figure the app shows is converted at one
 * rate, so there is one number to know at a time and nothing to keep: a row per
 * day would only be worth storing if historical prices were converted at their
 * own day's rate, and they are not - on purpose.
 *
 * Converting a price chart day by day mixes two movements into one line. Over
 * the last month the euro moved 1.65% against the dollar while a card in the
 * same window went from $1.40 to $0.22; the first is noise in a chart that
 * exists to show the second. One rate keeps the line about the card.
 */
let cached: { rate: number; day: string } | null = null

export default class CurrencyManager {
  /**
   * The rate to convert with, or null when the source cannot be reached - in
   * which case callers leave the price in the currency it was published in
   * rather than guessing at one.
   */
  async rate(): Promise<number | null> {
    const today = DateTime.now().toISODate()
    if (cached && cached.day === today) return cached.rate

    try {
      const response = await fetch(
        `${FRANKFURTER}/latest?base=${RATE_BASE}&symbols=${DISPLAY_CURRENCY}`,
        { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) }
      )
      if (!response.ok) return cached?.rate ?? null

      const payload = (await response.json()) as { rates?: Record<string, number> }
      const rate = payload.rates?.[DISPLAY_CURRENCY]
      if (typeof rate !== 'number') return cached?.rate ?? null

      // Kept under today's date, so the next day fetches again by itself.
      cached = { rate, day: today ?? '' }
      return rate
    } catch {
      // A rate the app already had beats no price at all; a cold process with
      // no rate shows dollars, which is what the figure actually is.
      return cached?.rate ?? null
    }
  }
}
