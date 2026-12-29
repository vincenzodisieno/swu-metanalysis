import MetaManager, {
  archetypeKey,
  BASE,
  COUNTABLE_DECK,
  FROM_BOTH,
  LEADER,
  OPP_BASE,
  OPP_LEADER,
} from '#managers/meta_manager'
import { entryScope, mergeScopes, tournamentScope } from '#managers/sql_scope'
import transactionService from '#services/transaction_service'
import { PLACEMENT_FIELD, type ListFilter } from '#constants/list_query'
import { evidenceOf, winRate } from '#constants/rates'

export type Games = { won: number; lost: number }

/** A deck worth preparing for, and what all the lists of the archetype did against it. */
export type RelevantOpponent = Games & {
  /** Its archetypeKey. */
  key: string
  /** How likely it is to be met, in percent; see DeckScore.metaRelevance. */
  relevance: number
}

export type CardMatchups = {
  opponents: RelevantOpponent[]
  /** What the lists running a card did against each opponent, by cardInZone. */
  withCard: Map<string, Map<string, Games>>
}

type Zone = 'main' | 'side'
type Opponent = { leader: string; base: string; metaRelevance: number }

/**
 * What every card of an archetype did against the decks most likely to be met, so that the
 * suggested list can prefer the ones that help where it matters.
 */
export default class CardMatchupManager {
  async forArchetype(leader: string, base: string, filters: ListFilter[]): Promise<CardMatchups> {
    // Whose lists are read can be narrowed to the winners; who is met cannot.
    const everybody = filters.filter((filter) => filter.field !== PLACEMENT_FIELD)
    const scores = await new MetaManager().getDeckScores(everybody)
    const relevant = scores.filter((deck) => deck.metaRelevance >= LEAST_RELEVANCE)

    const scope = { leader, base, filters, opponents: relevant }
    const archetype = await this.gamesOfArchetype(scope)
    const withCard = await this.gamesByCard(scope)

    const opponents = relevant.map((opponent): RelevantOpponent => {
      const key = archetypeKey(opponent.leader, opponent.base)
      const games = archetype.get(key) ?? { won: 0, lost: 0 }
      return { key, relevance: opponent.metaRelevance, ...games }
    })
    return { opponents, withCard }
  }

  private async gamesOfArchetype(scope: Scope): Promise<Map<string, Games>> {
    const rows = await this.rows(
      `select "oppLeader", "oppBase", sum(won)::int as won, sum(lost)::int as lost
       from met
       group by 1, 2`,
      scope
    )
    return new Map(rows.map((row) => [archetypeKey(row.oppLeader, row.oppBase), gamesOf(row)]))
  }

  private async gamesByCard(scope: Scope): Promise<Map<string, Map<string, Games>>> {
    const rows = await this.rows(
      `select name, zone, "oppLeader", "oppBase", sum(won)::int as won, sum(lost)::int as lost
       from met
       join deck_cards using (entry_id)
       group by 1, 2, 3, 4`,
      scope
    )

    const byCard = new Map<string, Map<string, Games>>()
    for (const row of rows) {
      const card = cardInZone(row.name, row.zone)
      const byOpponent = byCard.get(card) ?? new Map<string, Games>()
      byOpponent.set(archetypeKey(row.oppLeader, row.oppBase), gamesOf(row))
      byCard.set(card, byOpponent)
    }
    return byCard
  }

  /** A question asked of `met`: every list of the archetype against each opponent it met. */
  private async rows(
    question: string,
    { leader, base, filters, opponents }: Scope
  ): Promise<GamesRow[]> {
    const scope = mergeScopes(tournamentScope(filters), entryScope(filters))
    const result = await transactionService.getTransaction().rawQuery(
      `with relevant as (
         select * from jsonb_to_recordset(:opponents::jsonb) as deck(leader text, base text)
       ),
       met as (
         select e.id as entry_id, ${OPP_LEADER} as "oppLeader", ${OPP_BASE} as "oppBase",
                sum(m.wins) as won, sum(m.losses) as lost
         ${FROM_BOTH}
         where ${LEADER} = :leader and ${BASE} = :base and ${COUNTABLE_DECK}${scope.sql}
           and (${OPP_LEADER}, ${OPP_BASE}) in (select leader, base from relevant)
         group by 1, 2, 3
       )
       ${question}`,
      { leader, base, opponents: JSON.stringify(opponents.map(nameOf)), ...scope.bindings }
    )
    return result.rows
  }
}

/**
 * How many points a card's edge moves once its games are read opponent by opponent: up when
 * it does better than usual against the decks that count, down when it does worse.
 *
 * `edge` is the card's own over every game, 0-1, which is what an opponent nobody met with
 * and without the card leaves it at.
 */
export function shiftTowardField(
  name: string,
  zone: Zone,
  edge: number,
  { opponents, withCard }: CardMatchups
): number {
  const byOpponent = withCard.get(cardInZone(name, zone))
  if (!byOpponent) return 0

  let shift = 0
  for (const opponent of opponents) {
    const having = byOpponent.get(opponent.key)
    if (!having) continue

    const lacking = { won: opponent.won - having.won, lost: opponent.lost - having.lost }
    const rateWith = winRate(having.won, having.lost)
    const rateWithout = winRate(lacking.won, lacking.lost)
    if (rateWith === null || rateWithout === null) continue

    const edgeHere = rateWith - rateWithout
    shift += weightOf(opponent) * trustIn(having, lacking) * (edgeHere - edge)
  }
  return shift
}

/**
 * How much a deck counts, 1 being the whole field: its relevance, and half as much again for
 * every ten points it is ahead by. As recorded, because the expected rate makes a 3-7 look
 * even; where the games are few, trustIn already keeps them from saying much.
 */
function weightOf({ relevance, won, lost }: RelevantOpponent): number {
  const recorded = winRate(won, lost) ?? 0.5
  const behind = Math.max(0, 0.5 - recorded)
  return (relevance / 100) * (1 + behind * MORE_WHEN_BEHIND)
}

/**
 * How far a card's edge against one opponent is believed, 0-1: what cards really differ by,
 * against what so few games would make up by chance.
 */
function trustIn(having: Games, lacking: Games): number {
  const chance =
    COIN_TOSS / evidenceOf(having.won, having.lost).trials +
    COIN_TOSS / evidenceOf(lacking.won, lacking.lost).trials
  return REAL_DIFFERENCE ** 2 / (REAL_DIFFERENCE ** 2 + chance)
}

const cardInZone = (name: string, zone: Zone) => `${zone}:${name}`

const gamesOf = ({ won, lost }: Games): Games => ({ won, lost })
const nameOf = ({ leader, base }: Opponent) => ({ leader, base })

type Scope = { leader: string; base: string; filters: ListFilter[]; opponents: Opponent[] }
type GamesRow = Games & { name: string; zone: Zone; oppLeader: string; oppBase: string }

/** In percent. Below it a deck is met too rarely for a card to be chosen against it. */
const LEAST_RELEVANCE = 1

/**
 * How much a card's edge really changes from one opponent to the next, as a share of games:
 * two points. Measured on the seven sets on record, by looking for the same difference in
 * two halves of each archetype's lists. Most of what is seen is chance: a card that seemed
 * worth twenty points more against one deck was worth less than one in the weeks after.
 *
 * Trusting it more fills the lists with luck. Built on the first weeks of a set and checked
 * on the next four, the cards this brings in did 0.6 points better than the ones they
 * replace, give or take 0.7. At ten points instead of two they did no better, and half a
 * point worse against the very decks they were picked for.
 */
const REAL_DIFFERENCE = 0.02

/**
 * A matchup lost 40-60 counts one and a half times: a choice, not a measure. Checked the
 * same way it made the lists neither better nor worse, while four times as much took back
 * everything they had gained.
 */
const MORE_WHEN_BEHIND = 5

/** The variance of one game between equals. */
const COIN_TOSS = 0.25
