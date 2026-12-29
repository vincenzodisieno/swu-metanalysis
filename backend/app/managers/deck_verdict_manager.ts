import MetaManager, { archetypeKey, COUNTABLE_DECK, type DeckScore } from '#managers/meta_manager'
import { PILLAR_INCLUSION, type SuggestedCard } from '#managers/deck_suggestion'
import { entryScope, mergeScopes, tournamentScope } from '#managers/sql_scope'
import transactionService from '#services/transaction_service'
import { baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import { cardKey } from '#constants/cards'
import type { ListFilter } from '#constants/list_query'
import { playedSql } from '#constants/matches'
import { winPercentageOf } from '#constants/rates'
import type { Band } from '#constants/meta'

/** A card of the list being judged, by the key every printing of it shares. */
export type ListedCard = { name: string; key: string; quantity: number }

export type FieldOpponent = {
  leader: string
  base: string
  aspect: string
  label: string
  /** How likely it is to be met; see DeckScore.metaRelevance. */
  relevance: number
  matches: number
  /** The share of the games won, as recorded; null when the two never met. */
  winPercentage: number | null
  /** The chance of beating it, shrunk; see matchupExpectation. */
  expected: number
}

export type SimilarList = {
  entryId: number
  playerName: string
  tournamentName: string
  date: string
  rank: number | null
  players: number
  wins: number
  losses: number
  draws: number
  /** Main-deck cards in common, copies counted. */
  shared: number
}

export type SimilarLists = {
  /** The closest ones, best placed first among equals. */
  closest: SimilarList[]
  /** Everybody within a few cards of the list, and how they did together. */
  near: { lists: number; matches: number; winPercentage: number | null; within: number }
}

export type ChangeReason = 'pillar' | 'copies' | 'performer' | 'losing' | 'unplayed' | 'spare'

export type CardChange = {
  name: string
  quantity: number
  reason: ChangeReason
  /** Share of the archetype's lists running it in the main deck. */
  inclusion: number
  /** Points over the lists without it; null where there is nothing to compare. */
  edge: number | null
}

export type ListChanges = { add: CardChange[]; cut: CardChange[] }

export type DeckVerdict = {
  deck: {
    rank: number
    fieldSize: number
    relevance: number
    metaWinPercentage: number
    metaWinInterval: [number, number]
    band: Band
  }
  /** Of the cards nearly every list runs, how many this one has. */
  pillars: { held: number; total: number }
  /** The decks most likely to be across the table, the likeliest first. */
  opponents: FieldOpponent[]
  similar: SimilarLists
  /** Null where the archetype has too few lists to advise anything from. */
  changes: ListChanges | null
}

type Question = {
  leader: string
  base: string
  filters: ListFilter[]
  main: ListedCard[]
  /** What the base asks the main deck to hold. */
  mainSize: number
  /** Every main-deck card of the archetype, as the suggestion reads them. */
  evaluated: SuggestedCard[]
  archetypeLists: number
}

/**
 * Whether a list is ready for this meta, in the three parts the question has: is the
 * deck a good one to bring, is the list close to the ones that got those results, and
 * what would the results change in it.
 */
export default class DeckVerdictManager {
  async judge(question: Question): Promise<DeckVerdict | null> {
    const { leader, base, filters, main, evaluated } = question
    const meta = new MetaManager()
    const scores = await meta.getDeckScores(filters)
    const rank = scores.findIndex((deck) => deck.leader === leader && deck.base === base)
    if (rank === -1) return null

    const [matchups, similar] = await Promise.all([
      meta.getDeckMatchups(leader, base, filters),
      this.similarLists(question),
    ])

    return {
      deck: standingOf(scores[rank], rank + 1, scores.length),
      pillars: pillarsHeld(main, evaluated),
      opponents: likelyOpponents(scores, matchups, scores[rank]),
      similar,
      changes:
        question.archetypeLists >= LISTS_TO_ADVISE
          ? changesFor(main, evaluated, question.mainSize)
          : null,
    }
  }

  /**
   * The lists of the same archetype sharing the most cards with this one. "What did
   * people who registered nearly this do" is the closest thing to a result the list has
   * before it is played.
   */
  private async similarLists({
    leader,
    base,
    filters,
    main,
    mainSize,
  }: Question): Promise<SimilarLists> {
    const trx = transactionService.getTransaction()
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const within = Math.round(mainSize * NEAR_SHARE)

    const result = await trx.rawQuery(
      `with mine as (
         select * from jsonb_to_recordset(:cards::jsonb) as card(key text, quantity int)
       ),
       overlap as (
         select e.id, sum(least(dc.quantity, mine.quantity))::int as shared
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         join deck_cards dc on dc.entry_id = e.id and dc.zone = 'main'
         join cards c on c.id = dc.card_id
         join mine on mine.key = c.key
         where ${LEADER} = :leader and ${BASE} = :base and ${COUNTABLE_DECK}${scope.sql}
         group by e.id
       ),
       played as (
         select o.id, o.shared,
                count(m.id) filter (where ${playedSql('m')})::int as matches,
                count(m.id) filter (where m.winner = 'player')::int as wins,
                count(m.id) filter (where m.winner = 'opponent')::int as losses,
                count(m.id) filter (where m.winner = 'draw')::int as draws,
                coalesce(sum(m.wins), 0)::int as won,
                coalesce(sum(m.losses), 0)::int as lost
         from overlap o
         left join matches m on m.entry_id = o.id and m.opponent_entry_id is not null
         group by o.id, o.shared
       )
       select p.id as "entryId", p.shared, p.matches, p.wins, p.losses, p.draws, p.won, p.lost,
              e.rank, t.players, t.type as "tournamentName",
              to_char(t.date, 'YYYY-MM-DD') as date, pl.name as "playerName"
       from played p
       join entries e on e.id = p.id
       join tournaments t on t.id = e.tournament_id
       join players pl on pl.id = e.player_id
       order by p.shared desc, (e.rank::float8 / nullif(t.players, 0)) asc nulls last`,
      { cards: JSON.stringify(copiesByKey(main)), leader, base, ...scope.bindings }
    )

    const rows = result.rows as Record<string, unknown>[]
    const near = rows.filter((row) => Number(row.shared) >= within)
    return {
      closest: rows.slice(0, CLOSEST_SHOWN).map(similarList),
      near: { ...recordOf(near), within },
    }
  }
}

function standingOf(deck: DeckScore, rank: number, fieldSize: number): DeckVerdict['deck'] {
  return {
    rank,
    fieldSize,
    relevance: deck.metaRelevance,
    metaWinPercentage: deck.metaWinPercentage,
    metaWinInterval: deck.metaWinInterval,
    band: deck.band,
  }
}

function pillarsHeld(main: ListedCard[], evaluated: SuggestedCard[]) {
  const listed = new Set(main.map((card) => card.key))
  const pillars = evaluated.filter((card) => card.inclusion >= PILLAR_INCLUSION)
  const held = pillars.filter((card) => listed.has(cardKey(card.name)))
  return { held: held.length, total: pillars.length }
}

type Matchups = Awaited<ReturnType<MetaManager['getDeckMatchups']>>

/** An opponent never met counts at the deck's own rate, as it does in the meta win rate. */
function likelyOpponents(
  scores: DeckScore[],
  matchups: Matchups,
  deck: DeckScore
): FieldOpponent[] {
  const met = new Map(matchups.map((row) => [archetypeKey(row.leader, row.base), row]))
  return [...scores]
    .filter((opponent) => opponent.leader !== '' && opponent.base !== '')
    .sort((a, b) => b.metaRelevance - a.metaRelevance)
    .slice(0, OPPONENTS_SHOWN)
    .map((opponent) => {
      const matchup = met.get(archetypeKey(opponent.leader, opponent.base))
      return {
        leader: opponent.leader,
        base: opponent.base,
        aspect: opponent.aspect,
        label: opponent.label,
        relevance: opponent.metaRelevance,
        matches: matchup?.matches ?? 0,
        winPercentage: matchup?.winPercentage ?? null,
        expected: matchup?.expected ?? deck.winPercentage,
      }
    })
}

/**
 * What the archetype's results would change in the list, as many cards in as out.
 *
 * In: the cards nearly every list runs and this one lacks, then the copies it is short
 * of on those, then the choices whose lists clearly win more. Out: the cards whose lists
 * lose more, then the ones nobody else runs - the second only because there is nothing
 * to say for them, which is what the reason tells the reader.
 */
export function changesFor(
  main: ListedCard[],
  evaluated: SuggestedCard[],
  mainSize: number
): ListChanges {
  const statOf = new Map(evaluated.map((card) => [cardKey(card.name), card]))
  const quantityOf = new Map(main.map((card) => [card.key, card.quantity]))

  const wanted = additionsFor(evaluated, quantityOf)
  const missing = Math.max(0, mainSize - main.reduce((sum, card) => sum + card.quantity, 0))
  const removable = cutsFor(main, statOf)

  // Every card added takes the place of one cut, past the ones the list is short of.
  const room = missing + removable.reduce((sum, card) => sum + card.quantity, 0)
  const add = takeCopies(wanted, Math.min(room, missing + MAX_SWAPS))
  const added = add.reduce((sum, card) => sum + card.quantity, 0)
  const cut = takeCopies(removable, Math.max(0, added - missing))
  return { add, cut }
}

function additionsFor(evaluated: SuggestedCard[], quantityOf: Map<string, number>): CardChange[] {
  const missingPillars: CardChange[] = []
  const missingCopies: CardChange[] = []
  const performers: CardChange[] = []

  for (const card of evaluated) {
    const listed = quantityOf.get(cardKey(card.name)) ?? 0
    const short = card.quantity - listed
    if (short <= 0) continue
    const change = { name: card.name, quantity: short, inclusion: card.inclusion, edge: card.edge }

    if (card.inclusion >= PILLAR_INCLUSION) {
      if (listed === 0) missingPillars.push({ ...change, reason: 'pillar' })
      else missingCopies.push({ ...change, reason: 'copies' })
    } else if (
      listed === 0 &&
      card.inclusion >= PERFORMER_INCLUSION &&
      (card.assured ?? 0) > PERFORMER_EDGE
    ) {
      performers.push({ ...change, reason: 'performer' })
    }
  }

  missingPillars.sort((a, b) => b.inclusion - a.inclusion)
  missingCopies.sort((a, b) => b.inclusion - a.inclusion)
  performers.sort((a, b) => (b.edge ?? 0) - (a.edge ?? 0))
  return [...missingPillars, ...missingCopies, ...performers]
}

function cutsFor(main: ListedCard[], statOf: Map<string, SuggestedCard>): CardChange[] {
  const losing: CardChange[] = []
  const unplayed: CardChange[] = []
  const spare: CardChange[] = []

  for (const card of main) {
    const stat = statOf.get(card.key)
    if (!stat) {
      unplayed.push({
        name: card.name,
        quantity: card.quantity,
        reason: 'unplayed',
        inclusion: 0,
        edge: null,
      })
      continue
    }
    if (stat.inclusion >= PILLAR_INCLUSION) continue
    const change = { name: card.name, inclusion: stat.inclusion, edge: stat.edge }
    if (clearlyLoses(stat)) {
      losing.push({ ...change, quantity: card.quantity, reason: 'losing' })
    } else if (card.quantity > stat.quantity) {
      spare.push({ ...change, quantity: card.quantity - stat.quantity, reason: 'spare' })
    }
  }

  losing.sort((a, b) => (a.edge ?? 0) - (b.edge ?? 0))
  spare.sort((a, b) => (a.edge ?? 0) - (b.edge ?? 0))
  return [...losing, ...unplayed, ...spare]
}

/** Below zero even at the kind end of its doubt; `assured` is the unkind one. */
function clearlyLoses({ fieldEdge, assured }: SuggestedCard): boolean {
  if (fieldEdge === null || assured === null) return false
  const doubt = fieldEdge - assured
  return fieldEdge + doubt < 0
}

/** The first `copies` cards of an ordered list of changes, the last one cut to fit. */
function takeCopies(changes: CardChange[], copies: number): CardChange[] {
  const taken: CardChange[] = []
  let left = copies
  for (const change of changes) {
    if (left <= 0) break
    const quantity = Math.min(change.quantity, left)
    taken.push({ ...change, quantity })
    left -= quantity
  }
  return taken
}

/** One row per card: a list may name the same one twice, in two printings. */
function copiesByKey(main: ListedCard[]): { key: string; quantity: number }[] {
  const copies = new Map<string, number>()
  for (const card of main) copies.set(card.key, (copies.get(card.key) ?? 0) + card.quantity)
  return [...copies].map(([key, quantity]) => ({ key, quantity }))
}

function similarList(row: Record<string, unknown>): SimilarList {
  return {
    entryId: Number(row.entryId),
    playerName: String(row.playerName),
    tournamentName: String(row.tournamentName),
    date: String(row.date),
    rank: row.rank === null ? null : Number(row.rank),
    players: Number(row.players ?? 0),
    wins: Number(row.wins),
    losses: Number(row.losses),
    draws: Number(row.draws),
    shared: Number(row.shared),
  }
}

function recordOf(lists: Record<string, unknown>[]) {
  let matches = 0
  let won = 0
  let lost = 0
  for (const list of lists) {
    matches += Number(list.matches)
    won += Number(list.won)
    lost += Number(list.lost)
  }
  return { lists: lists.length, matches, winPercentage: winPercentageOf(won, lost) }
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')

const OPPONENTS_SHOWN = 10
const CLOSEST_SHOWN = 5

/** Nine cards in ten in common: past that two lists differ by taste, not by plan. */
const NEAR_SHARE = 0.9

/** Fewer lists than this are a handful of people agreeing, not the archetype. */
export const LISTS_TO_ADVISE = 10

/** A choice has to be made by a fifth of the lists before it is advice. */
const PERFORMER_INCLUSION = 20
/** Points of edge left after the doubt is taken off; see SuggestedCard.assured. */
const PERFORMER_EDGE = 0

/** Past this many the advice is another deck, not this one adjusted. */
const MAX_SWAPS = 9
