import MetaManager, {
  archetypeKey,
  matchupExpectation,
  weighMatchups,
  type DeckScore,
  type MatchupModel,
} from '#managers/meta_manager'
import { fieldSpecValidator } from '#validators/meta'
import type { ListFilter } from '#constants/list_query'

/** How many decks the default field names one by one; the rest is one row. */
export const FIELD_SIZE = 10

export type FieldSpec = {
  /** Each deck's share of the field, in percentage points. Zero leaves it out. */
  decks: { leader: string; base: string; weight: number }[]
  /** Whether the decks not named still fill whatever the named ones leave. */
  rest: boolean
}

export type FieldDeck = {
  leader: string
  base: string
  aspect: string
  label: string
  /** Its share of the expected field, the named decks and the rest summing to 100. */
  weight: number
  /** What the scope itself gives it, so a reader sees how far the guess moved it. */
  relevance: number
  /** False for a deck the scope never saw: there is nothing to weigh it with. */
  known: boolean
}

export type FieldRest = {
  weight: number
  decks: number
  included: boolean
}

export type FieldCandidate = {
  leader: string
  base: string
  aspect: string
  label: string
  entries: number
  matches: number
  /** Its usual shrunk rate in the scope, which the expected rate is read against. */
  winPercentage: number
  /** Against the expected field; see weighMatchups. */
  expectedPercentage: number
  /** The same weighting over the matchups as recorded, over the opponents met. */
  rawExpectedPercentage: number | null
  /** Expected less usual: what the field on paper does to this deck. */
  delta: number
  /** Share of the field's weight it has actually played against. */
  coverage: number
}

export type FieldReport = {
  field: FieldDeck[]
  rest: FieldRest
  candidates: FieldCandidate[]
}

export type FieldMatchup = {
  leader: string
  base: string
  aspect: string
  label: string
  weight: number
  matches: number
  wins: number
  losses: number
  draws: number
  rawPercentage: number | null
  expectedPercentage: number
  /** Points this opponent moves the deck's expected rate: weight times the gap. */
  effect: number
}

export type FieldDeckReport = {
  deck: FieldCandidate
  matchups: FieldMatchup[]
  rest: FieldRest & { effect: number }
}

const round2 = (value: number) => Number(value.toFixed(2))
const labelOf = (leader: string, base: string) => [leader, base].filter(Boolean).join(' · ')

/**
 * The weights a field resolves to: the named decks at what they were given,
 * and - where the rest is kept - every other deck in the scope sharing what is
 * left over in proportion to its relevance.
 *
 * Named decks are percentages of the field rather than weights to be
 * normalised, because that is how a reader thinks about a tournament: "a fifth
 * of the room on Lando" leaves four fifths to everyone else. When the named
 * decks already pass a hundred, or the rest is dropped, they are scaled to fill
 * the field on their own.
 *
 * With no spec the field is the scope's own, named down to its first
 * FIELD_SIZE decks so there is something to edit.
 */
export function resolveField(
  relevance: Map<string, number>,
  spec: FieldSpec | null
): { weights: Map<string, number>; named: string[]; rest: FieldRest } {
  if (!spec) {
    const ordered = [...relevance.entries()].sort((a, b) => b[1] - a[1])
    const named = ordered.slice(0, FIELD_SIZE).map(([key]) => key)
    const tail = ordered.slice(FIELD_SIZE).filter(([, weight]) => weight > 0)
    return {
      weights: new Map(relevance),
      named,
      rest: {
        weight: tail.reduce((sum, [, weight]) => sum + weight, 0),
        decks: tail.length,
        included: true,
      },
    }
  }

  const given = new Map<string, number>()
  for (const deck of spec.decks) {
    given.set(archetypeKey(deck.leader, deck.base), Math.max(0, deck.weight))
  }
  const namedTotal = [...given.values()].reduce((sum, weight) => sum + weight, 0)

  const others = [...relevance.entries()].filter(([key, weight]) => !given.has(key) && weight > 0)
  const othersTotal = others.reduce((sum, [, weight]) => sum + weight, 0)
  const restShare = spec.rest && othersTotal > 0 ? Math.max(0, 100 - namedTotal) : 0

  const raw = new Map<string, number>(given)
  for (const [key, weight] of others) raw.set(key, (weight / othersTotal) * restShare)

  const total = namedTotal + restShare
  const scale = total > 0 ? 100 / total : 0
  const weights = new Map([...raw].map(([key, weight]) => [key, weight * scale]))

  return {
    weights,
    named: [...given.entries()]
      .filter(([, weight]) => weight > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => key),
    rest: { weight: restShare * scale, decks: others.length, included: spec.rest },
  }
}

/**
 * The tournament a reader expects, and what does well against it.
 *
 * The matchups and each deck's usual rate come from the scope, exactly as the
 * standings read them; only the weights change. The meta win rate weighs a
 * deck's matchups by the field the scope actually had - this weighs them by
 * the field somebody is about to walk into, which is the question a player
 * asks the week before an event.
 */
export default class FieldManager {
  /** The `field` parameter as the client sends it: JSON, validated like a body. */
  async parse(raw: string | undefined | null): Promise<FieldSpec | null> {
    if (!raw) return null
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = undefined
    }
    // Validated even when the JSON did not parse, so a broken link answers 422
    // the same way a field with a negative share does.
    return fieldSpecValidator.validate(parsed)
  }

  async report(filters: ListFilter[], spec: FieldSpec | null): Promise<FieldReport> {
    const { scores, model, ownRate } = await new MetaManager().scoreDecks(filters)
    const { weights, named, rest } = resolveField(relevanceOf(scores), spec)
    const byKey = new Map(scores.map((deck) => [archetypeKey(deck.leader, deck.base), deck]))

    const candidates = this.candidates(scores, model, ownRate, weights).sort(
      (a, b) => b.expectedPercentage - a.expectedPercentage || b.entries - a.entries
    )

    return {
      field: named.map((key) => fieldDeck(key, weights, byKey)),
      rest: { ...rest, weight: round2(rest.weight) },
      candidates,
    }
  }

  async deck(
    filters: ListFilter[],
    spec: FieldSpec | null,
    leader: string,
    base: string
  ): Promise<FieldDeckReport | null> {
    const { scores, model, ownRate } = await new MetaManager().scoreDecks(filters)
    const key = archetypeKey(leader, base)
    const own = ownRate.get(key)
    if (own === undefined) return null

    const { weights, named, rest } = resolveField(relevanceOf(scores), spec)
    const byKey = new Map(scores.map((deck) => [archetypeKey(deck.leader, deck.base), deck]))
    const candidate = this.candidates(
      scores.filter((deck) => archetypeKey(deck.leader, deck.base) === key),
      model,
      ownRate,
      weights
    )[0]

    const pairs = new Map(
      model.pairs.filter((pair) => pair.player === key).map((pair) => [pair.opponent, pair])
    )
    const effectOf = (opponent: string) => {
      const pair = pairs.get(opponent)
      const expected = pair ? matchupExpectation(model, pair, own) : own
      return { pair, expected, effect: ((weights.get(opponent) ?? 0) / 100) * (expected - own) }
    }

    const namedSet = new Set(named)
    const restEffect = [...weights.keys()]
      .filter((opponent) => !namedSet.has(opponent))
      .reduce((sum, opponent) => sum + effectOf(opponent).effect, 0)

    return {
      deck: candidate,
      matchups: named.map((opponent) => {
        const { pair, expected, effect } = effectOf(opponent)
        const shown = fieldDeck(opponent, weights, byKey)
        const wins = pair?.wins ?? 0
        const draws = pair?.draws ?? 0
        const matches = pair?.matches ?? 0
        return {
          leader: shown.leader,
          base: shown.base,
          aspect: shown.aspect,
          label: shown.label,
          weight: shown.weight,
          matches,
          wins,
          draws,
          losses: matches - wins - draws,
          rawPercentage: pair && matches > 0 ? round2((pair.successes / matches) * 100) : null,
          expectedPercentage: round2(expected * 100),
          effect: round2(effect * 100),
        }
      }),
      rest: { ...rest, weight: round2(rest.weight), effect: round2(restEffect * 100) },
    }
  }

  private candidates(
    scores: DeckScore[],
    model: MatchupModel,
    ownRate: Map<string, number>,
    weights: Map<string, number>
  ): FieldCandidate[] {
    const against = weighMatchups(model, ownRate, weights)
    return scores.map((deck) => {
      const key = archetypeKey(deck.leader, deck.base)
      const own = ownRate.get(key) ?? deck.winPercentage / 100
      const result = against.get(key)
      const expected = (result?.shrunk ?? own) * 100
      return {
        leader: deck.leader,
        base: deck.base,
        aspect: deck.aspect,
        label: deck.label,
        entries: deck.entries,
        matches: deck.totalMatches,
        winPercentage: round2(own * 100),
        expectedPercentage: round2(expected),
        rawExpectedPercentage: result && result.raw !== null ? round2(result.raw * 100) : null,
        delta: round2(expected - own * 100),
        coverage: round2(result?.faced ?? 0),
      }
    })
  }
}

function relevanceOf(scores: DeckScore[]): Map<string, number> {
  return new Map(scores.map((deck) => [archetypeKey(deck.leader, deck.base), deck.metaRelevance]))
}

function fieldDeck(
  key: string,
  weights: Map<string, number>,
  byKey: Map<string, DeckScore>
): FieldDeck {
  const known = byKey.get(key)
  const [leader, base] = key.split('||')
  return {
    leader: known?.leader ?? leader,
    base: known?.base ?? base,
    aspect: known?.aspect ?? '',
    label: known?.label ?? labelOf(leader, base),
    weight: round2(weights.get(key) ?? 0),
    relevance: known?.metaRelevance ?? 0,
    known: Boolean(known),
  }
}
