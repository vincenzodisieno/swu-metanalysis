/**
 * The publisher's own site, read the way its pages read it: public, unauthenticated, and
 * nobody's documented contract. It moved to another CMS in December 2026 and the old
 * address stopped existing overnight, so whoever reads it must fail loudly.
 */
const OFFICIAL_API = 'https://back.starwarsunlimited.com/api'

/** A page of cards is several megabytes and takes its time. */
const TIMEOUT_MS = 120_000

export async function readOfficial<T>(path: string, query: Record<string, string>): Promise<T> {
  const response = await fetch(`${OFFICIAL_API}/${path}?${new URLSearchParams(query)}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) {
    throw new Error(`starwarsunlimited.com answered HTTP ${response.status} for ${path}`)
  }
  return (await response.json()) as T
}
