/**
 * The languages the publisher prints cards in, and the one everything else is
 * keyed to.
 *
 * English is the catalog: names arrive from melee in English, every decklist is
 * resolved against it, and `cards` holds it. The rest are translations laid over
 * it for display, per card - a language that has not been given a card yet falls
 * back to English for that card alone, not for the whole language.
 */
export const CARD_BASE_LOCALE = 'en'

export const CARD_LOCALES = ['en', 'it', 'fr', 'de', 'es'] as const

export type CardLocale = (typeof CARD_LOCALES)[number]

export const isCardLocale = (value: unknown): value is CardLocale =>
  typeof value === 'string' && (CARD_LOCALES as readonly string[]).includes(value)

/** Ends the address of a picture stored on its side, to be turned a quarter clockwise. */
export const TURNED_PICTURE = '#turned'

/**
 * Decklists and standings spell a card two different ways:
 *   standings  "Luke Skywalker, I Can Save Him - Data Vault"
 *   decklists  "Luke Skywalker | I Can Save Him"
 * and swu-db keeps Name and Subtitle apart. Everything is normalised to one
 * key so a lookup works whichever source the string came from.
 *
 * Two more differences are not spelling variants but catalog conventions, and
 * both left real decks with no art and no resolved printing:
 *
 * - A transforming leader is one name in a decklist and two in the catalog,
 *   joined by "//" ("Chancellor Palpatine // Darth Sidious"). Only the front
 *   is ever written by a player, so only the front is keyed.
 * - swu-db writes C-3PO with a zero. Nobody typing a decklist does, and the
 *   two characters are indistinguishable at a glance, so they fold together.
 *   Both sides go through this function, so the fold is symmetric and can only
 *   collide two cards whose names differ by nothing but O and 0.
 */
/**
 * What some exports print in front of the name.
 *
 * Two shapes, both seen in the archive and neither part of any card's name:
 *
 *   135/257 Dark Maul, Se Venge Enfin
 *   SOR•FR - 072/252 - U - Retranché
 *
 * The second is a full citation - set, language, collector number, rarity - and
 * is matched on that whole shape rather than by cutting at the last dash, which
 * would eat half of every name that contains one.
 */
const CITATION_PREFIX =
  /^\s*[A-Z]{2,4}\s*[•·]\s*[A-Z]{2}\s*-\s*\d{1,4}\s*\/\s*\d{1,4}\s*-\s*[A-Z]{1,2}\s*-\s*/i
/**
 * `135/257 Dark Maul` and `009/264 - S - Dark Maul`.
 *
 * The second carries the rarity between two dashes and reached the archive from
 * a French export; without it the whole citation stayed in the name and the
 * card resolved to nothing. Anchored to the start and requiring the two numbers
 * first, so it cannot eat a name that merely contains a dash.
 */
const COLLECTOR_PREFIX = /^\s*\d{1,4}\s*\/\s*\d{1,4}\s*(?:-\s*[A-Z]{1,2}\s*-\s*|\s+)/i

export function cardKey(name: string, subtitle?: string | null): string {
  const front = name.replace(CITATION_PREFIX, '').replace(COLLECTOR_PREFIX, '').split('//')[0]
  const full = subtitle ? `${front} ${subtitle}` : front
  return full
    .toLowerCase()
    .replaceAll('|', ' ')
    .replaceAll(',', ' ')
    .replaceAll('0', 'o')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * The same key with the subtitle dropped, from a label that carries one.
 *
 * The last resort when the full key misses: swu-db's own subtitles carry
 * typos - "Iden Versio | Infero Squad Commander" is the catalog's spelling,
 * not a scraping error - and a leader whose name matches is a better answer
 * than a blank tile. Only ever used where the name reaches a single printing,
 * because a name alone is not an identifier.
 */
export function cardNameKey(label: string): string {
  return cardKey(label.split(/[|,]/)[0])
}

/**
 * The card as melee names it in a link, which is the only thing on a decklist
 * page that identifies a printing rather than describing it.
 *
 * A record on a decklist reads
 *   <a href="/Card/View/previzsla-strongwilledruler">Pre Vizsla | Strong-Willed Ruler</a>
 * and the slug is the name and the subtitle with everything but letters and
 * digits removed, joined by one hyphen. Verified against a whole list: thirty-one
 * cards, thirty-one links, every slug reproduced by this function.
 *
 * It matters because a written name is not always an identifier. The catalog
 * holds five different cards called Millennium Falcon, all legal in the same
 * format, and a list that writes only that name is undecidable from the text -
 * but melee has already decided, and this is where it says so.
 *
 * The hyphen is unambiguous even for names that contain one: "Obi-Wan" loses it
 * to the same rule, so exactly one hyphen survives, between name and subtitle.
 * A card with no subtitle has none at all.
 */
export function meleeSlug(name: string, subtitle?: string | null): string {
  const strip = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const front = strip(name.split('//')[0])
  const back = subtitle ? strip(subtitle) : ''
  return back ? `${front}-${back}` : front
}

/**
 * Promo sets the publisher's own database has not published, read from swudb.com
 * instead, with what each is called and where it sorts among the expansions.
 *
 * The official feed is the catalog's source and stays it: these are the few
 * sets it is late on. The 2026 gift box - three Icons cards, on sale from 20
 * November 2026 - was on swudb and nowhere in the feed. A set the feed starts
 * publishing is read from the feed and skipped here, so an entry can stay until
 * somebody tidies it away. The sort value sits just after its expansion's; the
 * variant type is what the printings are called, as the feed names its other
 * promos ("Costco Exclusive", "Movie Promo").
 */
export const SWUDB_ONLY_SETS: Record<string, { sortValue: number; variantType: string }> = {
  G26: { sortValue: 120, variantType: 'Gift Box' },
}
