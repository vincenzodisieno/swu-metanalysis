import {
  CURRENCIES,
  PRICE_SOURCES,
  PRICE_SOURCE_CURRENCY,
  type Currency,
  type PriceSource,
} from '#constants/prices'

/** Which market a reader takes prices from, and the money they read them in. */
export type PriceChoice = { source: PriceSource; currency: Currency }

/** Remembered in a cookie, like the language, so that the page the server draws is right too. */
export const PRICE_COOKIE = 'prices'

/** Where nothing says who is reading: the market of the country the site is written in. */
export const DEFAULT_PRICE_CHOICE: PriceChoice = { source: 'cardmarket', currency: 'EUR' }

export const writePriceChoice = ({ source, currency }: PriceChoice) => `${source}.${currency}`

/** Null for a cookie that is not there, or that names something the site no longer offers. */
export function readPriceChoice(cookie: string | null | undefined): PriceChoice | null {
  const [source, currency] = (cookie ?? '').split('.')
  const isKnown =
    (PRICE_SOURCES as readonly string[]).includes(source) &&
    (CURRENCIES as readonly string[]).includes(currency)
  return isKnown ? { source: source as PriceSource, currency: currency as Currency } : null
}

/**
 * A first guess for a page drawn before the browser can say anything: the country in its
 * language, "en-GB". Rough, because half of Europe reads the web in American English; the
 * time zone corrects it as soon as the page is open.
 */
export function choiceForLanguage(acceptLanguage: string | null): PriceChoice {
  const country = /^\s*[a-z]+-([A-Z]{2})\b/.exec(acceptLanguage ?? '')?.[1]
  for (const { currency, countries } of PLACES) {
    if (country && countries.includes(country)) return choiceIn(currency)
  }
  return DEFAULT_PRICE_CHOICE
}

/** The browser's own time zone, "Europe/Rome": where somebody is, whatever they read in. */
export function choiceForTimeZone(timeZone: string | undefined): PriceChoice {
  if (!timeZone) return DEFAULT_PRICE_CHOICE
  for (const { currency, zones } of PLACES) {
    if (zones.some((zone) => timeZone.startsWith(zone))) return choiceIn(currency)
  }
  const isNearEurope = NEAR_EUROPE.some((zone) => timeZone.startsWith(zone))
  return isNearEurope ? DEFAULT_PRICE_CHOICE : choiceIn(PRICE_SOURCE_CURRENCY.tcgplayer)
}

/** Cardmarket sells within Europe: from anywhere else, its prices are somebody else's. */
function choiceIn(currency: Currency): PriceChoice {
  return { source: OVERSEAS.includes(currency) ? 'tcgplayer' : 'cardmarket', currency }
}

const OVERSEAS: Currency[] = ['USD', 'CAD', 'AUD', 'BRL', 'NZD', 'MXN', 'SGD']

const NEAR_EUROPE = ['Europe/', 'Africa/', 'Atlantic/', 'UTC', 'Etc/']

/** The countries with a currency of their own; a zone may be a whole continent's prefix. */
const PLACES: { currency: Currency; countries: string[]; zones: string[] }[] = [
  { currency: 'USD', countries: ['US'], zones: ['Pacific/Honolulu'] },
  {
    currency: 'GBP',
    countries: ['GB'],
    zones: ['Europe/London', 'Europe/Belfast', 'Europe/Jersey', 'Europe/Guernsey'],
  },
  {
    currency: 'CAD',
    countries: ['CA'],
    zones: [
      'America/Toronto',
      'America/Montreal',
      'America/Vancouver',
      'America/Edmonton',
      'America/Winnipeg',
      'America/Regina',
      'America/Halifax',
      'America/Moncton',
      'America/St_Johns',
    ],
  },
  { currency: 'AUD', countries: ['AU'], zones: ['Australia/'] },
  { currency: 'PLN', countries: ['PL'], zones: ['Europe/Warsaw'] },
  {
    currency: 'BRL',
    countries: ['BR'],
    zones: [
      'America/Sao_Paulo',
      'America/Bahia',
      'America/Fortaleza',
      'America/Recife',
      'America/Belem',
      'America/Manaus',
      'America/Cuiaba',
      'America/Campo_Grande',
    ],
  },
  { currency: 'CZK', countries: ['CZ'], zones: ['Europe/Prague'] },
  { currency: 'SEK', countries: ['SE'], zones: ['Europe/Stockholm'] },
  { currency: 'CHF', countries: ['CH'], zones: ['Europe/Zurich'] },
  { currency: 'NZD', countries: ['NZ'], zones: ['Pacific/Auckland'] },
  { currency: 'DKK', countries: ['DK'], zones: ['Europe/Copenhagen'] },
  { currency: 'NOK', countries: ['NO'], zones: ['Europe/Oslo'] },
  {
    currency: 'MXN',
    countries: ['MX'],
    zones: [
      'America/Mexico_City',
      'America/Monterrey',
      'America/Tijuana',
      'America/Cancun',
      'America/Merida',
      'America/Chihuahua',
      'America/Hermosillo',
    ],
  },
  { currency: 'HUF', countries: ['HU'], zones: ['Europe/Budapest'] },
  { currency: 'SGD', countries: ['SG'], zones: ['Asia/Singapore'] },
]
