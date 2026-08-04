/**
 * Decklists and standings spell a card two different ways:
 *   standings  "Luke Skywalker, I Can Save Him - Data Vault"
 *   decklists  "Luke Skywalker | I Can Save Him"
 * and swu-db keeps Name and Subtitle apart. Everything is normalised to one
 * key so a lookup works whichever source the string came from.
 */
export function cardKey(name: string, subtitle?: string | null): string {
  const full = subtitle ? `${name} ${subtitle}` : name
  return full
    .toLowerCase()
    .replaceAll('|', ' ')
    .replaceAll(',', ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** A leader as a decklist writes it: "Name | Subtitle" or "Name, Subtitle". */
export function cardKeyFromLabel(label: string): string {
  return cardKey(label)
}
