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
export function cardKey(name: string, subtitle?: string | null): string {
  const front = name.split('//')[0]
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
