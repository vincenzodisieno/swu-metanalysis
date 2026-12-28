import { DateTime } from 'luxon'
import { CURRENCIES, RATE_BASE, type Currency } from '#constants/prices'

/** How much of each currency one euro buys. */
export type Rates = Record<Currency, number>

/**
 * Frankfurter republishes the European Central Bank's daily reference rates.
 * Free, no key, and the rate a European reader is used to seeing quoted.
 */
const FRANKFURTER = 'https://api.frankfurter.dev/v1'

/**
 * Today's rates, held in memory for the day.
 *
 * Deliberately not a table: a row per day would only be worth storing if historical prices
 * were converted at their own day's rate, and they are not - on purpose.
 *
 * Converting a price chart day by day mixes two movements into one line. Over
 * the last month the euro moved 1.65% against the dollar while a card in the
 * same window went from $1.40 to $0.22; the first is noise in a chart that
 * exists to show the second. One rate keeps the line about the card.
 */
let cached: { rates: Rates; day: string } | null = null

export default class CurrencyManager {
  /**
   * The rates to convert with, or null when the source cannot be reached - in which case the
   * site leaves every price in the currency of its own market rather than guessing at one.
   */
  async rates(): Promise<Rates | null> {
    const today = DateTime.now().toISODate()
    if (cached && cached.day === today) return cached.rates

    try {
      const others = CURRENCIES.filter((currency) => currency !== RATE_BASE)
      const response = await fetch(
        `${FRANKFURTER}/latest?base=${RATE_BASE}&symbols=${others.join(',')}`,
        { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) }
      )
      if (!response.ok) return cached?.rates ?? null

      const payload = (await response.json()) as { rates?: Record<string, number> }
      const rates = { ...payload.rates, [RATE_BASE]: 1 } as Rates
      // One missing would turn every price of whoever chose it into nothing.
      const isWhole = CURRENCIES.every((currency) => typeof rates[currency] === 'number')
      if (!isWhole) return cached?.rates ?? null

      // Kept under today's date, so the next day fetches again by itself.
      cached = { rates, day: today ?? '' }
      return rates
    } catch {
      // Yesterday's rate beats no conversion at all.
      return cached?.rates ?? null
    }
  }
}
