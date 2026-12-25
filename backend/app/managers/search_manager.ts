import transactionService from '#services/transaction_service'
import localeService from '#services/locale_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'

export type SearchReport = {
  decks: { leader: string; base: string; aspect: string; entries: number }[]
  cards: { id: number; name: string; subtitle: string | null; type: string; set: string }[]
  players: { id: number; name: string; entries: number }[]
  tournaments: {
    id: number
    type: string
    location: string
    country: string
    date: string
    players: number
  }[]
}

/**
 * One box over everything the site holds.
 *
 * Every word has to be found, in any order and across the columns that name the thing:
 * "lando vigilance" is a deck and "store milano" an event, and neither is written that
 * way anywhere.
 */
export default class SearchManager {
  async search(text: string): Promise<SearchReport> {
    const words = wordsOf(text)
    if (words.length === 0) return { decks: [], cards: [], players: [], tournaments: [] }

    // One after the other: they share the request's one connection.
    const decks = await this.decks(words)
    const cards = await this.cards(words)
    const players = await this.players(words)
    const tournaments = await this.tournaments(words)
    return { decks, cards, players, tournaments }
  }

  /** Most played first, over the whole archive: a deck is looked up by name, not by scope. */
  private async decks(words: string[]): Promise<SearchReport['decks']> {
    const match = everyWord(`leader || ' ' || base`, words)
    const result = await transactionService.getTransaction().rawQuery(
      `select leader, base, aspect, sum(entries)::int as entries
       from (
         select ${LEADER} as leader, ${BASE} as base, coalesce(${ASPECT}, '') as aspect,
                count(*) as entries
         from entries e
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where e.leader_card_id is not null and e.base_card_id is not null
         group by 1, 2, 3
       ) decks
       where ${match.sql}
       group by 1, 2, 3
       order by 4 desc
       limit ${LIMIT}`,
      match.bindings
    )
    return result.rows as SearchReport['decks']
  }

  /** Expansions only, as a promo would answer for the card it reprints. */
  private async cards(words: string[]): Promise<SearchReport['cards']> {
    const match = everyWord(
      `c.name || ' ' || coalesce(c.subtitle, '') || ' ' || coalesce(tr.name, '') || ' ' || coalesce(tr.subtitle, '')`,
      words
    )
    const result = await transactionService.getTransaction().rawQuery(
      `select * from (
         select distinct on (c.key, c.type)
                c.id, coalesce(tr.name, c.name) as name, coalesce(tr.subtitle, c.subtitle) as subtitle,
                c.type, c."set", c.set_sort
         from cards c
         left join card_translations tr on tr.card_id = c.id and tr.locale = :locale
         where c.main_set and ${match.sql}
         order by c.key, c.type, c.set_sort desc
       ) found
       order by set_sort desc nulls last, name
       limit ${LIMIT}`,
      { ...match.bindings, locale: localeService.get() }
    )
    return (result.rows as Record<string, unknown>[]).map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      subtitle: (row.subtitle as string | null) ?? null,
      type: String(row.type),
      set: String(row.set),
    }))
  }

  private async players(words: string[]): Promise<SearchReport['players']> {
    const match = everyWord('p.name', words)
    const result = await transactionService.getTransaction().rawQuery(
      `select p.id, p.name, count(e.id)::int as entries
       from players p
       join entries e on e.player_id = p.id
       where ${match.sql}
       group by p.id
       order by 3 desc, p.name
       limit ${LIMIT}`,
      match.bindings
    )
    return result.rows as SearchReport['players']
  }

  private async tournaments(words: string[]): Promise<SearchReport['tournaments']> {
    const match = everyWord(
      `t.type || ' ' || t.location || ' ' || t.country || ' ' || t."set" || ' ' || t."date"::text`,
      words
    )
    const result = await transactionService.getTransaction().rawQuery(
      `select t.id, t.type, t.location, t.country, t."date"::text as date, t.players
       from tournaments t
       where ${match.sql}
       order by t."date" desc, t.players desc
       limit ${LIMIT}`,
      match.bindings
    )
    return result.rows as SearchReport['tournaments']
  }
}

const LIMIT = 6

/** Past this a search is a sentence, and every word is one more scan of the table. */
const MAX_WORDS = 5

const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean).slice(0, MAX_WORDS)

/** `%` and `_` are what a player may have in a name, not a pattern the reader wrote. */
const literal = (word: string) => word.replace(/[\\%_]/g, (mark) => `\\${mark}`)

function everyWord(text: string, words: string[]) {
  const bindings: Record<string, string> = {}
  const clauses = words.map((word, index) => {
    bindings[`word${index}`] = `%${literal(word)}%`
    return `${text} ilike :word${index}`
  })
  return { sql: `(${clauses.join(' and ')})`, bindings }
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
