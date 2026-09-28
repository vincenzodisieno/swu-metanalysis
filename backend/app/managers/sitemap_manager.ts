import { baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import transactionService from '#services/transaction_service'

/** The same two expressions the standings group by; see MetaManager. */
const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')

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
  /* One page per card, which is what a search for a card name should land on -
     and the one page here that answers a question asked outside this hobby's
     own vocabulary. */
  cards: { table: 'cards', changed: 'updated_at' },
} as const

export type SitemapResource = keyof typeof SOURCES

export const SITEMAP_RESOURCES = Object.keys(SOURCES) as SitemapResource[]

export const isSitemapResource = (value: string): value is SitemapResource =>
  Object.hasOwn(SOURCES, value)

export type SitemapEntry = { id: number; changed: string | null }

/**
 * An archetype has no row of its own - it is derived from the leader and base
 * an entry resolved to - so it is listed as the pair rather than as an id, and
 * the frontend turns that into the address.
 */
export type SitemapArchetype = { leader: string; base: string; changed: string | null }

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
   * Every archetype that has ever been registered, with when it last was.
   *
   * One page rather than segments: an archetype is a leader and a base played
   * together, and even a mature format holds a few hundred of them - three
   * orders of magnitude below the point where a sitemap has to be split.
   *
   * The unknown pair is dropped for the same reason the standings drop it: it
   * is not an archetype, it is a decklist whose names matched no printing, and
   * it has no page.
   */
  async archetypes(): Promise<SitemapArchetype[]> {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select ${LEADER} as leader,
              ${BASE} as base,
              max(e.updated_at) as changed
         from entries e
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
        where not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')
        group by 1, 2
        order by 1, 2`
    )

    return result.rows.map((row: { leader: string; base: string; changed: Date | null }) => ({
      leader: row.leader,
      base: row.base,
      changed: row.changed ? new Date(row.changed).toISOString() : null,
    }))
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
