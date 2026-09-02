import { AsyncLocalStorage } from 'node:async_hooks'
import { CARD_BASE_LOCALE, isCardLocale, type CardLocale } from '#constants/cards'

const localeStorage = new AsyncLocalStorage<CardLocale>()

/**
 * The language this request wants its cards in, without threading it through
 * every manager - the same reasoning, and the same mechanism, as the
 * request-scoped transaction.
 *
 * A card is named in a dozen places: the catalog, a decklist, the art index the
 * whole interface draws from. Passing a locale down to each of them would put
 * an argument on methods that have nothing else to do with language, and one
 * forgotten call site is a page that silently reverts to English.
 *
 * Outside a request there is no locale and English is the answer, which is what
 * a job or a seeder wants: the catalog is English.
 */
class LocaleService {
  runWithLocale<T>(locale: CardLocale, callback: () => Promise<T> | T): Promise<T> | T {
    return localeStorage.run(locale, callback)
  }

  get(): CardLocale {
    return localeStorage.getStore() ?? CARD_BASE_LOCALE
  }

  /** Whether anything has to be laid over the catalog at all. */
  isBase(): boolean {
    return this.get() === CARD_BASE_LOCALE
  }
}

export default new LocaleService()

/**
 * The language a request asks for, from the header the client sends or, failing
 * that, from what the browser says it prefers.
 *
 * The client's own choice wins: someone reading the interface in Italian on a
 * German laptop is asking for Italian, and `Accept-Language` would overrule
 * them. The header is only the fallback that makes a first visit land in the
 * right language before anyone has chosen anything.
 */
export function resolveLocale(header: string | null, acceptLanguage: string | null): CardLocale {
  if (isCardLocale(header)) return header

  for (const part of (acceptLanguage ?? '').split(',')) {
    // "it-CH;q=0.9" - the region and the weight are both dropped: the catalog
    // is printed per language, not per country.
    const tag = part.trim().split(';')[0].split('-')[0].toLowerCase()
    if (isCardLocale(tag)) return tag
  }

  return CARD_BASE_LOCALE
}
