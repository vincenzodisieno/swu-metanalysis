import MetaManager, {
  archetypeKey,
  matchupExpectation,
  weighMatchups,
  type DeckScore,
  type MatchupModel,
} from '#managers/meta_manager'
import { fieldSpecValidator } from '#validators/meta'
import type { ListFilter } from '#constants/list_query'
import { winPercentageOf } from '#constants/rates'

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
  /** What the field's own scope gives it, so a reader sees how far the guess moved it. */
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

/** Where the field's weights were read from, and how much there was to read. */
export type FieldSource = {
  /** Null when the field is the scope's own; see countryScope. */
  country: string | null
  decks: number
  entries: number
}

export type FieldReport = {
  source: FieldSource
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
 * The scope the field is read from: the same events, in one country.
 *
 * Only the weights come from it. A country's own matches are too few to rate a
 * matchup on, and a deck nobody brings there would have no record at all - yet
 * it may be the one to bring - so the matchups and every deck's rate stay those
 * of the whole scope.
 */
export function countryScope(filters: ListFilter[], country: string): ListFilter[] {
  const others = filters.filter((filter) => filter.field !== 'country')
  return [...others, { field: 'country', operator: 'eq', value: country }]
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

  async report(
    filters: ListFilter[],
    spec: FieldSpec | null,
    country: string | null = null
  ): Promise<FieldReport> {
    const field = await readField(filters, spec, country)
    const { scores, model, ownRate, weights } = field

    const candidates = candidatesOf(scores, model, ownRate, weights).sort(
      (a, b) => b.expectedPercentage - a.expectedPercentage || b.entries - a.entries
    )

    return {
      source: sourceOf(country, field.fieldScores),
      field: field.named.map((key) => fieldDeck(key, field)),
      rest: { ...field.rest, weight: round2(field.rest.weight) },
      candidates,
    }
  }

  async deck(
    filters: ListFilter[],
    spec: FieldSpec | null,
    leader: string,
    base: string,
    country: string | null = null
  ): Promise<FieldDeckReport | null> {
    const field = await readField(filters, spec, country)
    const { scores, model, ownRate, weights, named, rest } = field
    const key = archetypeKey(leader, base)
    const own = ownRate.get(key)
    if (own === undefined) return null

    const candidate = candidatesOf(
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
        const shown = fieldDeck(opponent, field)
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
          rawPercentage: pair ? winPercentageOf(pair.gameWins, pair.gameLosses) : null,
          expectedPercentage: round2(expected * 100),
          effect: round2(effect * 100),
        }
      }),
      rest: { ...rest, weight: round2(rest.weight), effect: round2(restEffect * 100) },
    }
  }
}

export type ReadField = {
  /** The whole scope's decks, which every matchup and usual rate come from. */
  scores: DeckScore[]
  /** The decks of the scope the weights were read from; see countryScope. */
  fieldScores: DeckScore[]
  model: MatchupModel
  ownRate: Map<string, number>
  weights: Map<string, number>
  named: string[]
  rest: FieldRest
  byKey: Map<string, DeckScore>
  fieldByKey: Map<string, DeckScore>
}

/**
 * The field as every reading of it starts: the scope's decks, matchups and
 * rates, and the weights the spec resolves to over the relevance of the scope -
 * or of one country's events in it - so the field page, a deck against it and a
 * reader's own games all weigh the same field.
 */
export async function readField(
  filters: ListFilter[],
  spec: FieldSpec | null,
  country: string | null
): Promise<ReadField> {
  const meta = new MetaManager()
  const { scores, model, ownRate } = await meta.scoreDecks(filters)
  const fieldScores = country ? await meta.getDeckScores(countryScope(filters, country)) : scores
  const { weights, named, rest } = resolveField(relevanceOf(fieldScores), spec)
  return {
    scores,
    fieldScores,
    model,
    ownRate,
    weights,
    named,
    rest,
    byKey: keyed(scores),
    fieldByKey: keyed(fieldScores),
  }
}

/**
 * Every deck of the scope read against the weighted field: its usual rate, the
 * rate its matchups give against these weights, and how much of the field it met.
 */
export function candidatesOf(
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

function relevanceOf(scores: DeckScore[]): Map<string, number> {
  return new Map(scores.map((deck) => [archetypeKey(deck.leader, deck.base), deck.metaRelevance]))
}

function keyed(scores: DeckScore[]): Map<string, DeckScore> {
  return new Map(scores.map((deck) => [archetypeKey(deck.leader, deck.base), deck]))
}

function sourceOf(country: string | null, fieldScores: DeckScore[]): FieldSource {
  let entries = 0
  for (const deck of fieldScores) entries += deck.entries
  return { country, decks: fieldScores.length, entries }
}

/**
 * A deck of the field as shown: named and labelled by the scope its matchups come
 * from, weighed by the one the field was read from. `known` stays about the first,
 * because a deck with no matchups is one nothing can be weighed against.
 */
export function fieldDeck(key: string, field: ReadField): FieldDeck {
  const known = field.byKey.get(key)
  const seen = known ?? field.fieldByKey.get(key)
  const [leader, base] = key.split('||')
  return {
    leader: seen?.leader ?? leader,
    base: seen?.base ?? base,
    aspect: seen?.aspect ?? '',
    label: seen?.label ?? labelOf(leader, base),
    weight: round2(field.weights.get(key) ?? 0),
    relevance: field.fieldByKey.get(key)?.metaRelevance ?? 0,
    known: Boolean(known),
  }
}
