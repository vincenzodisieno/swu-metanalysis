import db from '@adonisjs/lucid/services/db'
import Match from '#models/match'
import transactionService from '#services/transaction_service'
import type { BaseArchetype } from '#constants/star_wars'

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
  /** The archetype's own numbers, so a card's split has something to beat. */
  baseline: { decks: number; matches: number; games: number; winPercentage: number }
  cards: DeckCardStats[]
}

export type DeckScore = {
  leader: string
  base: BaseArchetype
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

const META_WEIGHT = 40
const WIN_WEIGHT = 60
const META_SHARE_CAP = 15
const WIN_BASELINE = 50
const WIN_SOFTNESS = 10
const PRIOR_WIN_RATE = 0.5

export default class MetaManager {
  async getDeckScores(): Promise<DeckScore[]> {
    const trx = transactionService.getTransaction()

    const rows = await Match.query({ client: trx })
      .join('rounds', 'matches.round_id', 'rounds.id')
      .whereNotNull('matches.player_id')
      .whereNot((builder) =>
        builder.where('matches.player_leader', 'Unknown').where('matches.player_base', 'Unknown')
      )
      .select('matches.player_leader as leader', 'matches.player_base as base')
      .select(
        db.raw(
          `count(distinct concat(rounds.tournament_id, '-', matches.player_id)) as "playCount"`
        )
      )
      .sum('matches.wins as totalWins')
      .sum('matches.losses as totalLosses')
      .sum('matches.draws as totalDraws')
      .groupBy('matches.player_leader', 'matches.player_base')

    const stats = rows.map((row) => {
      const extras = row.$extras
      const wins = Number(extras.totalWins ?? 0)
      const losses = Number(extras.totalLosses ?? 0)
      const draws = Number(extras.totalDraws ?? 0)
      return {
        leader: String(extras.leader),
        base: String(extras.base) as BaseArchetype,
        playCount: Number(extras.playCount ?? 0),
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
   * The archetype is identified the way getDeckScores identifies it, by the
   * leader and base denormalised onto the match, not by the deck row: a match
   * has an archetype even when no decklist was published.
   */
  async getDeckCards(leader: string, base: string): Promise<DeckCardsReport> {
    const trx = transactionService.getTransaction()

    const [baselineRow] = await trx
      .query()
      .from('matches as m')
      .where('m.player_leader', leader)
      .where('m.player_base', base)
      .whereNotNull('m.player_id')
      .whereNotNull('m.player_deck_id')
      .select(
        db.raw('count(distinct m.player_deck_id)::int as decks'),
        db.raw('count(*)::int as matches'),
        db.raw('coalesce(sum(m.wins + m.losses + m.draws), 0)::int as games'),
        db.raw('coalesce(sum(m.wins), 0)::int as wins')
      )

    const baselineGames = Number(baselineRow?.games ?? 0)
    const baseline = {
      decks: Number(baselineRow?.decks ?? 0),
      matches: Number(baselineRow?.matches ?? 0),
      games: baselineGames,
      winPercentage:
        baselineGames > 0 ? round2((Number(baselineRow.wins) / baselineGames) * 100) : 0,
    }

    /*
     * deck_stats collapses each deck to its own record first, so a deck that
     * played nine matches counts once per card rather than nine times when the
     * card slots are joined on.
     */
    const rows = await trx.rawQuery(
      `with arch_matches as (
         select m.player_deck_id as deck_id, m.wins, m.losses, m.draws
         from matches m
         where m.player_leader = :leader
           and m.player_base = :base
           and m.player_id is not null
           and m.player_deck_id is not null
       ),
       deck_stats as (
         select deck_id,
                count(*) as matches,
                sum(wins) as wins,
                sum(wins + losses + draws) as games
         from arch_matches
         group by deck_id
       ),
       card_slots as (
         select d.id as deck_id, 'main' as zone, c->>'name' as name, (c->>'quantity')::int as quantity
         from decks d cross join lateral jsonb_array_elements(d.main_deck) c
         where d.id in (select deck_id from deck_stats)
         union all
         select d.id, 'side', c->>'name', (c->>'quantity')::int
         from decks d cross join lateral jsonb_array_elements(d.sideboard) c
         where d.id in (select deck_id from deck_stats)
       )
       select cs.name,
              cs.zone,
              cs.quantity,
              count(distinct cs.deck_id)::int as decks,
              sum(ds.matches)::int as matches,
              sum(ds.games)::int as games,
              sum(ds.wins)::int as wins
       from card_slots cs
       join deck_stats ds on ds.deck_id = cs.deck_id
       group by cs.name, cs.zone, cs.quantity
       having sum(ds.games) > 0
       order by cs.name, cs.zone, cs.quantity`,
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
     * A deck can appear under the same card twice (two in main, one in side),
     * so summing the split deck counts would double it. The distinct total is
     * taken separately.
     */
    const totals = await trx.rawQuery(
      `with arch_matches as (
         select distinct m.player_deck_id as deck_id
         from matches m
         where m.player_leader = :leader
           and m.player_base = :base
           and m.player_id is not null
           and m.player_deck_id is not null
       ),
       card_decks as (
         select d.id as deck_id, c->>'name' as name
         from decks d cross join lateral jsonb_array_elements(d.main_deck) c
         where d.id in (select deck_id from arch_matches)
         union
         select d.id, c->>'name'
         from decks d cross join lateral jsonb_array_elements(d.sideboard) c
         where d.id in (select deck_id from arch_matches)
       )
       select name, count(distinct deck_id)::int as decks
       from card_decks
       group by name`,
      { leader, base }
    )

    for (const row of totals.rows as Record<string, unknown>[]) {
      const card = byCard.get(String(row.name))
      if (card) card.decks = Number(row.decks)
    }

    const cards = [...byCard.values()].sort(
      (a, b) => b.decks - a.decks || a.name.localeCompare(b.name)
    )

    return { leader, base, baseline, cards }
  }
}
