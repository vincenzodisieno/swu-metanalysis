import transactionService from '#services/transaction_service'

/**
 * What a search engine needs to know about this site, which is only two things
 * per page: its address and when it last changed.
 *
 * It does not go through the list managers, and that is the point. A sitemap
 * covers every row rather than a page of them - tens of thousands of decklists
 * once a set has been out a while - and the list endpoints are capped at a
 * hundred rows a request, so building one through them would be hundreds of
 * round trips for two columns each. This asks for the two columns.
 *
 * Sitemaps are capped by the standard at 50,000 URLs, so a resource with more
 * than that is served in segments and the index names them all.
 */
export const SITEMAP_SEGMENT_SIZE = 50_000

/** The resources with a page of their own, and where their rows come from. */
const SOURCES = {
  tournaments: { table: 'tournaments', changed: 'updated_at' },
  entries: { table: 'entries', changed: 'updated_at' },
  players: { table: 'players', changed: 'updated_at' },
} as const

export type SitemapResource = keyof typeof SOURCES

export const SITEMAP_RESOURCES = Object.keys(SOURCES) as SitemapResource[]

export const isSitemapResource = (value: string): value is SitemapResource =>
  Object.hasOwn(SOURCES, value)

export type SitemapEntry = { id: number; changed: string | null }

export default class SitemapManager {
  /** How many segments each resource needs, so the index can name them. */
  async counts(): Promise<Record<SitemapResource, number>> {
    const trx = transactionService.getTransaction()
    const counts = {} as Record<SitemapResource, number>

    for (const resource of SITEMAP_RESOURCES) {
      const result = await trx.rawQuery(
        `select count(*)::int as total from ${SOURCES[resource].table}`
      )
      counts[resource] = result.rows[0]?.total ?? 0
    }

    return counts
  }

  /**
   * One segment, in a stable order.
   *
   * Ordered by id rather than by date: a sitemap is fetched again and again,
   * and a row moving between segments because something else was updated is a
   * row a crawler sees twice and then not at all.
   */
  async segment(resource: SitemapResource, page: number, size?: number): Promise<SitemapEntry[]> {
    const trx = transactionService.getTransaction()
    const { table, changed } = SOURCES[resource]
    /*
     * The caller may ask for a smaller segment than the cap, and does: one row
     * here becomes one address per language, and the standard caps a sitemap
     * file at 50,000 addresses. Clamped rather than trusted, so the parameter
     * cannot be used to ask for the whole table in one query.
     */
    const limit = Math.min(Math.max(size ?? SITEMAP_SEGMENT_SIZE, 1), SITEMAP_SEGMENT_SIZE)
    const offset = (Math.max(page, 1) - 1) * limit

    const result = await trx.rawQuery(
      `select id, ${changed} as changed
         from ${table}
        order by id
        limit ? offset ?`,
      [limit, offset]
    )

    return result.rows.map((row: { id: number; changed: Date | null }) => ({
      id: row.id,
      changed: row.changed ? new Date(row.changed).toISOString() : null,
    }))
  }
}
