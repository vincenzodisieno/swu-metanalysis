import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import { tournamentScope } from '#managers/tournament_scope'
import type { ListFilter } from '#constants/list_query'

export type CardCopyStats = {
  zone: 'main' | 'side'
  quantity: number
  /** Distinct decklists running exactly this many copies in this zone. */
  decks: number
  matches: number
  games: number
  winPercentage: number
}

export type DeckCardStats = {
  name: string
  /** Decks running the card at all, in either zone; drives the default order. */
  decks: number
  copies: CardCopyStats[]
}

export type DeckCardsReport = {
  leader: string
  base: string
  aspect: string
  /** The archetype's own numbers, so a card's split has something to beat. */
  baseline: { decks: number; matches: number; games: number; winPercentage: number }
  cards: DeckCardStats[]
}

export type MatchupArchetype = {
  leader: string
  base: string
  aspect: string
  matches: number
  wins: number
  losses: number
  draws: number
  winPercentage: number
}

export type MatchupCell = {
  player: number
  opponent: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Match win rate, the measure a matchup is normally quoted in. */
  winPercentage: number
}

export type MatchupReport = {
  archetypes: MatchupArchetype[]
  cells: MatchupCell[]
}

export type DeckScore = {
  leader: string
  base: string
  /** SWU aspect the archetype is coloured by. */
  aspect: string
  totalMatches: number
  rawWinPercentage: number
  winPercentage: number
  metaPercentage: number
  metaScore: number
  winScore: number
  totalScore: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const round2 = (value: number) => Number(value.toFixed(2))

/** Map key for one archetype. The separator cannot occur in a card name, so
 *  two different pairs can never collapse onto the same key. */
const archetypeKey = (leader: string, base: string) => `${leader}||${base}`

const META_WEIGHT = 40
const WIN_WEIGHT = 60
const META_SHARE_CAP = 15
const WIN_BASELINE = 50
const WIN_SOFTNESS = 10
const PRIOR_WIN_RATE = 0.5

/*
 * The archetype is stored nowhere. It is derived from the base card an entry
 * resolved to, falling back to the raw scraped name when the catalog has no
 * printing under that name. Both expressions come from #constants/star_wars so
 * the queries below cannot drift apart from each other or from the TypeScript
 * version of the same rule.
 */
const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const OPP_LEADER = leaderLabelSql('olc', 'oe.leader_name')
const OPP_BASE = baseArchetypeSql('obc', 'oe.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')

/**
 * A match with the player's side resolved to an archetype.
 *
 * tournaments is joined even when nothing is being filtered on it: every one of
 * these reports answers to the same tournament filters as the list pages, and a
 * join on a primary key the row already carries costs nothing.
 */
const FROM_PLAYER = `
  from matches m
  join entries e on e.id = m.entry_id
  join tournaments t on t.id = e.tournament_id
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

/** ...and with the opponent's side resolved too. Excludes byes either way. */
const FROM_BOTH = `${FROM_PLAYER}
  join entries oe on oe.id = m.opponent_entry_id
  left join cards olc on olc.id = oe.leader_card_id
  left join cards obc on obc.id = oe.base_card_id`

/** An entry whose leader and base both failed to resolve says nothing. */
const KNOWN = `not (${LEADER} = 'Unknown' and ${BASE} = 'Unknown')`
const OPP_KNOWN = `not (${OPP_LEADER} = 'Unknown' and ${OPP_BASE} = 'Unknown')`

export default class MetaManager {
  /**
   * Meta share is counted in entries rather than matches: an entry is one
   * player bringing one deck to one tournament, which is the unit "how much of
   * the field was this deck" actually means. Win rate is counted over every
   * match row, both perspectives included, because that is the per-deck view.
   */
  async getDeckScores(filters: ListFilter[] = []): Promise<DeckScore[]> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)

    const result = await trx.rawQuery(
      `select ${LEADER} as leader,
              ${BASE} as base,
              ${ASPECT} as aspect,
              count(distinct e.id)::int as "playCount",
              coalesce(sum(m.wins), 0)::int as "totalWins",
              coalesce(sum(m.losses), 0)::int as "totalLosses",
              coalesce(sum(m.draws), 0)::int as "totalDraws"
       ${FROM_PLAYER}
       where ${KNOWN}${scope.sql}
       group by 1, 2, 3`,
      scope.bindings
    )

    const stats = (result.rows as Record<string, unknown>[]).map((row) => {
      const wins = Number(row.totalWins ?? 0)
      const losses = Number(row.totalLosses ?? 0)
      const draws = Number(row.totalDraws ?? 0)
      return {
        leader: String(row.leader),
        base: String(row.base),
        aspect: String(row.aspect ?? ''),
        playCount: Number(row.playCount ?? 0),
        wins,
        games: wins + losses + draws,
      }
    })

    const totalOccurrences = stats.reduce((sum, s) => sum + s.playCount, 0) || 1

    const established = stats.filter((s) => s.games > 30)
    const avgGames =
      established.length > 0
        ? established.reduce((sum, s) => sum + s.games, 0) / established.length
        : 0
    const priorGames = clamp(Math.round(avgGames * 0.5), 15, 100)
    const priorWins = priorGames * PRIOR_WIN_RATE

    const rated = stats.map((s) => {
      const rawWin = s.games > 0 ? (s.wins / s.games) * 100 : 0
      const smoothedWin = ((s.wins + priorWins) / (s.games + priorGames)) * 100
      const metaPct = (s.playCount / totalOccurrences) * 100
      return { ...s, rawWin, smoothedWin, metaPct }
    })

    const scored = rated.map((r) => {
      const cappedMeta = Math.min(r.metaPct, META_SHARE_CAP)
      const metaScore = (Math.log(cappedMeta + 1) / Math.log(META_SHARE_CAP + 1)) * META_WEIGHT

      const edge = r.smoothedWin - WIN_BASELINE
      const winScore = WIN_WEIGHT / (1 + Math.exp(-edge / WIN_SOFTNESS))

      return {
        leader: r.leader,
        base: r.base,
        aspect: r.aspect,
        totalMatches: r.games,
        rawWinPercentage: round2(r.rawWin),
        winPercentage: round2(r.smoothedWin),
        metaPercentage: round2(r.metaPct),
        metaScore: round2(metaScore),
        winScore: round2(winScore),
        totalScore: round2(metaScore + winScore),
      }
    })

    return scored.sort((a, b) => b.totalScore - a.totalScore)
  }

  /**
   * Archetype versus archetype, as a matrix.
   *
   * Every match is stored twice, once from each side, which is exactly what a
   * matchup table wants: the row is the deck being played, the column the deck
   * being faced, and the two directions are separate rows that should mirror
   * each other. Quoted as match win rate rather than the game win rate the
   * meta table uses - a matchup is won or lost, not won 2-1.
   *
   * Covers every archetype. `limit` keeps only the most played ones and is
   * there for callers that want an excerpt; the default is the whole matrix,
   * however many pairs that turns out to be.
   *
   * Rows and columns follow the meta ranking, not raw match count, so the
   * matrix reads in the same order as the meta table. Pairs the meta table
   * does not score - they only ever show up as an opponent - sort last.
   */
  async getMatchups(
    limit: number | null = null,
    filters: ListFilter[] = []
  ): Promise<MatchupReport> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)

    /*
     * The clause is built rather than bound because a null bind parameter has
     * no inferable type in Postgres and the driver rejects it outright. The
     * value is a validated positive integer and goes through Math.trunc, so
     * nothing but digits can reach the statement.
     */
    const limitClause = limit === null ? '' : `limit ${Math.trunc(limit)}`

    const rows = await trx.rawQuery(
      `with played as (
         select ${LEADER} as leader,
                ${BASE} as base,
                ${OPP_LEADER} as opp_leader,
                ${OPP_BASE} as opp_base,
                m.winner
         ${FROM_BOTH}
         where ${KNOWN} and ${OPP_KNOWN}${scope.sql}
       ),
       ranked as (
         select leader, base, count(*) as matches
         from played
         group by leader, base
         order by matches desc
         ${limitClause}
       )
       select p.leader, p.base, p.opp_leader, p.opp_base,
              count(*)::int as matches,
              count(*) filter (where p.winner = 'player')::int as wins,
              count(*) filter (where p.winner = 'opponent')::int as losses,
              count(*) filter (where p.winner = 'draw')::int as draws
       from played p
       join ranked r1 on r1.leader = p.leader and r1.base = p.base
       join ranked r2 on r2.leader = p.opp_leader and r2.base = p.opp_base
       group by p.leader, p.base, p.opp_leader, p.opp_base`,
      scope.bindings
    )

    const totals = await trx.rawQuery(
      `select ${LEADER} as leader,
              ${BASE} as base,
              ${ASPECT} as aspect,
              count(*)::int as matches,
              count(*) filter (where m.winner = 'player')::int as wins,
              count(*) filter (where m.winner = 'opponent')::int as losses,
              count(*) filter (where m.winner = 'draw')::int as draws
       ${FROM_BOTH}
       where ${KNOWN} and ${OPP_KNOWN}${scope.sql}
       group by 1, 2, 3
       order by matches desc
       ${limitClause}`,
      scope.bindings
    )

    const archetypes: MatchupArchetype[] = (totals.rows as Record<string, unknown>[]).map((row) => {
      const matches = Number(row.matches)
      return {
        leader: String(row.leader),
        base: String(row.base),
        aspect: String(row.aspect ?? ''),
        matches,
        wins: Number(row.wins),
        losses: Number(row.losses),
        draws: Number(row.draws),
        winPercentage: matches > 0 ? round2((Number(row.wins) / matches) * 100) : 0,
      }
    })

    // Meta order, so the first row of the matrix is the deck at the top of
    // /meta and the two pages read the same way. Archetypes the meta table
    // does not score - they only ever appear as an opponent - sort last.
    const scores = await this.getDeckScores(filters)
    const rankOf = new Map(scores.map((score, i) => [archetypeKey(score.leader, score.base), i]))
    const rank = (a: MatchupArchetype) =>
      rankOf.get(archetypeKey(a.leader, a.base)) ?? Number.MAX_SAFE_INTEGER
    archetypes.sort((a, b) => rank(a) - rank(b) || b.matches - a.matches)

    const indexOf = new Map(archetypes.map((a, i) => [archetypeKey(a.leader, a.base), i]))

    const cells: MatchupCell[] = []
    for (const row of rows.rows as Record<string, unknown>[]) {
      const player = indexOf.get(archetypeKey(String(row.leader), String(row.base)))
      const opponent = indexOf.get(archetypeKey(String(row.opp_leader), String(row.opp_base)))
      if (player === undefined || opponent === undefined) continue
      const matches = Number(row.matches)
      cells.push({
        player,
        opponent,
        matches,
        wins: Number(row.wins),
        losses: Number(row.losses),
        draws: Number(row.draws),
        winPercentage: matches > 0 ? round2((Number(row.wins) / matches) * 100) : 0,
      })
    }

    return { archetypes, cells }
  }

  /**
   * Per-card win rate inside one archetype, split by how many copies a deck
   * ran in the main deck and in the sideboard.
   *
   * Answers "how many copies of this card should I play": a card at 3 copies
   * and a card at 1 copy are different decisions, and lumping them together
   * hides exactly the comparison being asked for.
   *
   * Every split carries its deck and match counts because the small ones are
   * misleading on their own - a card that only one deck ran, in a tournament
   * that deck happened to win, reads as a 100% card.
   *
   * Counted per entry, not per decklist: an entry has an archetype even when
   * the player never published a list, and those entries still belong in the
   * baseline the card splits are compared against.
   */
  async getDeckCards(
    leader: string,
    base: string,
    filters: ListFilter[] = []
  ): Promise<DeckCardsReport> {
    const trx = transactionService.getTransaction()
    const scope = tournamentScope(filters)
    const bindings = { leader, base, ...scope.bindings }

    const baselineResult = await trx.rawQuery(
      `select max(${ASPECT}) as aspect,
              count(distinct e.id)::int as decks,
              count(*)::int as matches,
              coalesce(sum(m.wins + m.losses + m.draws), 0)::int as games,
              coalesce(sum(m.wins), 0)::int as wins
       ${FROM_PLAYER}
       where ${LEADER} = :leader and ${BASE} = :base${scope.sql}`,
      bindings
    )

    const baselineRow = (baselineResult.rows as Record<string, unknown>[])[0]
    const baselineGames = Number(baselineRow?.games ?? 0)
    const baseline = {
      decks: Number(baselineRow?.decks ?? 0),
      matches: Number(baselineRow?.matches ?? 0),
      games: baselineGames,
      winPercentage:
        baselineGames > 0 ? round2((Number(baselineRow.wins) / baselineGames) * 100) : 0,
    }

    /*
     * entry_stats collapses each entry to its own record first, so an entry
     * that played nine matches counts once per card rather than nine times
     * when the card slots are joined on.
     */
    const rows = await trx.rawQuery(
      `with arch as (
         select e.id as entry_id, m.wins, m.losses, m.draws
         ${FROM_PLAYER}
         where ${LEADER} = :leader and ${BASE} = :base${scope.sql}
       ),
       entry_stats as (
         select entry_id,
                count(*) as matches,
                sum(wins) as wins,
                sum(wins + losses + draws) as games
         from arch
         group by entry_id
       )
       select dc.name,
              dc.zone,
              dc.quantity,
              count(distinct dc.entry_id)::int as decks,
              sum(es.matches)::int as matches,
              sum(es.games)::int as games,
              sum(es.wins)::int as wins
       from deck_cards dc
       join entry_stats es on es.entry_id = dc.entry_id
       group by dc.name, dc.zone, dc.quantity
       having sum(es.games) > 0
       order by dc.name, dc.zone, dc.quantity`,
      { leader, base }
    )

    const byCard = new Map<string, DeckCardStats>()

    for (const row of rows.rows as Record<string, unknown>[]) {
      const name = String(row.name)
      const games = Number(row.games)
      const card = byCard.get(name) ?? { name, decks: 0, copies: [] }
      card.copies.push({
        zone: row.zone === 'side' ? 'side' : 'main',
        quantity: Number(row.quantity),
        decks: Number(row.decks),
        matches: Number(row.matches),
        games,
        winPercentage: games > 0 ? round2((Number(row.wins) / games) * 100) : 0,
      })
      byCard.set(name, card)
    }

    /*
     * An entry can appear under the same card twice (two in main, one in side),
     * so summing the split deck counts would double it. The distinct total is
     * taken separately.
     */
    const totals = await trx.rawQuery(
      `with arch as (
         select distinct e.id as entry_id
         ${FROM_PLAYER}
         where ${LEADER} = :leader and ${BASE} = :base${scope.sql}
       )
       select dc.name, count(distinct dc.entry_id)::int as decks
       from deck_cards dc
       where dc.entry_id in (select entry_id from arch)
       group by dc.name`,
      bindings
    )

    for (const row of totals.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      if (card) card.decks = Number(row.decks)
    }

    const cards = [...byCard.values()].sort(
      (a, b) => b.decks - a.decks || a.name.localeCompare(b.name)
    )

    return { leader, base, aspect: String(baselineRow?.aspect ?? ''), baseline, cards }
  }
}
