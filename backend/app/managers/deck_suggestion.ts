import type { CardZoneStats, DeckCardStats, DeckCardsReport } from '#managers/meta_manager'
import { shrinkage } from '#managers/meta_manager'
import { shiftTowardField, type CardMatchups } from '#managers/card_matchups'
import { MAIN_DECK_SIZE } from '#constants/star_wars'

/**
 * A legal main deck is fifty cards, and the field plays exactly what its base
 * asks for - fifty, unless the base moves it; see mainDeckSize.
 */
export const MAIN_SIZE = MAIN_DECK_SIZE
export const SIDE_SIZE = 10
export const MAX_COPIES = 3

/**
 * The share of lists past which a card is the archetype rather than a choice
 * inside it - the same line the archetype page draws its "core" band at.
 */
export const PILLAR_INCLUSION = 80

/**
 * A card one list ran is that player's idea, not something the field tried;
 * however well the list did, there is nothing to compare it against. On a big
 * archetype two lists are still a handful of people, so the floor grows with
 * it: a choice has to be made by at least this share of the lists.
 */
export const MIN_DECKS = 2
export const MIN_SHARE = 2

/**
 * How many standard errors a figure is discounted by before it is ranked.
 *
 * One: enough that a card played over a hundred games at 55% ranks above one
 * played over two at 60% - the second figure could be anything - while a card
 * that really does better, over enough games to show it, still comes first.
 */
export const CONFIDENCE = 1

export type SuggestionReason = 'pillar' | 'performer' | 'filler'

export type SuggestedCard = {
  name: string
  zone: 'main' | 'side'
  quantity: number
  reason: SuggestionReason
  /** Share of the archetype's lists that run it in this zone, 0-100. */
  inclusion: number
  decks: number
  games: number
  /** Win percentage of the lists running it, drawn toward the archetype's own. */
  winPercentage: number
  /**
   * Points over the lists that leave it out of this zone, both sides drawn
   * toward the archetype. Null where no list leaves it out: there is nothing to
   * beat, and zero would claim the card makes no difference.
   */
  edge: number | null
  /**
   * The edge against the field of now: higher than `edge` for a card that does best against
   * the most relevant decks, the ones the archetype loses to above all. Null where `edge` is.
   */
  fieldEdge: number | null
  /**
   * That less what its sample leaves uncertain, which is what the free slots are
   * ranked by. Null where `edge` is.
   */
  assured: number | null
}

export type SuggestedDeck = {
  main: SuggestedCard[]
  side: SuggestedCard[]
  mainCount: number
  sideCount: number
}

type Split = { games: number; winPercentage: number }

const successes = (split: Split) => (split.games * split.winPercentage) / 100

/** One standard error of a rate read over this many games. */
const spread = (rate: number, games: number) => Math.sqrt((rate * (1 - rate)) / Math.max(games, 1))

/**
 * Every card of the archetype read the way the suggestion reads it: its share
 * of lists, its smoothed rate, its edge over the lists without it, and the
 * count that played best. Exported for the import page, which holds a pasted
 * list against exactly these numbers - two readings of one archetype that
 * disagreed would leave a reader trusting neither.
 *
 * Without `matchups` a card is read over all its games alike, which is enough for
 * whoever only wants to know how widely it is played.
 */
export function evaluateCards(
  report: DeckCardsReport,
  matchups: CardMatchups | null = null
): {
  main: SuggestedCard[]
  side: SuggestedCard[]
} {
  const lists = report.baseline.decks
  if (lists === 0) return { main: [], side: [] }

  const archetypeRate = report.baseline.winPercentage / 100
  const zoneOf = (card: DeckCardStats, zone: 'main' | 'side') =>
    card.zones.find((split) => split.zone === zone) ?? null

  const { strength } = shrinkage(
    report.cards.flatMap((card) =>
      card.zones.map((split) => ({ successes: successes(split), trials: split.games }))
    )
  )
  const draw = (wins: number, games: number, toward: number) =>
    (wins + strength * toward) / (games + strength)

  function shiftOf(name: string, { zone, winPercentage, without }: CardZoneStats): number {
    if (!matchups || !without) return 0
    const recordedEdge = (winPercentage - without.winPercentage) / 100
    return shiftTowardField(name, zone, recordedEdge, matchups)
  }

  function evaluate(card: DeckCardStats, zone: 'main' | 'side'): SuggestedCard | null {
    const split = zoneOf(card, zone)
    if (!split || split.decks === 0) return null

    const rate = draw(successes(split), split.games, archetypeRate)
    const without = split.without
      ? draw(successes(split.without), split.without.games, archetypeRate)
      : null
    const edge = without === null ? null : rate - without
    const fieldEdge = edge === null ? null : edge + shiftOf(card.name, split)
    const assured =
      fieldEdge === null
        ? null
        : fieldEdge -
          CONFIDENCE * (spread(rate, split.games) + spread(without!, split.without!.games))

    // The count that did best once its own sample is accounted for: in practice
    // the count most lists run, unless another one is clearly better.
    const counts = card.copies.filter((copy) => copy.zone === zone)
    const best = counts.reduce<{ quantity: number; score: number; decks: number } | null>(
      (top, copy) => {
        const drawn = draw(successes(copy), copy.games, rate)
        const score = drawn - CONFIDENCE * spread(drawn, copy.games)
        if (!top || score > top.score || (score === top.score && copy.decks > top.decks)) {
          return { quantity: copy.quantity, score, decks: copy.decks }
        }
        return top
      },
      null
    )

    return {
      name: card.name,
      zone,
      quantity: Math.min(MAX_COPIES, best?.quantity ?? 1),
      reason: 'filler',
      inclusion: (split.decks / lists) * 100,
      decks: split.decks,
      games: split.games,
      winPercentage: rate * 100,
      edge: edge === null ? null : edge * 100,
      fieldEdge: fieldEdge === null ? null : fieldEdge * 100,
      assured: assured === null ? null : assured * 100,
    }
  }

  const all = (zone: 'main' | 'side') =>
    report.cards
      .map((card) => evaluate(card, zone))
      .filter((card): card is SuggestedCard => card !== null)

  return { main: all('main'), side: all('side') }
}

/**
 * The main deck and the ten an archetype's own results point at.
 *
 * Two passes, because the question has two halves. What the archetype is - the
 * cards nearly every list runs - is not up for a vote: those go in first, at
 * whatever count played best. What is left over is the choice the field is
 * still making, and those slots go to the cards whose lists beat the lists
 * without them by the most that can be relied on: each figure drawn toward the
 * archetype's average, moved toward the decks most likely to be met (see
 * shiftTowardField), then discounted by what its sample leaves uncertain.
 * Drawing alone was not enough - on a big archetype every edge shrinks to a
 * fraction of a point, and among fractions a card three lists tried still
 * outranked one a hundred lists play. The discount is what makes use count: a
 * card over a hundred games at 55% is a surer edge than one over two at 60%.
 *
 * The copies follow the same rule inside one card: the count that did best once
 * its sample is accounted for, which in practice is the count most lists run
 * unless another one is clearly better.
 *
 * The sideboard is read the same way. It used to be filled by how widely each
 * card is kept there alone, on the idea that a side card's rate is its
 * matchups' rate - but the rate here is the whole list's record, the lists that
 * keep the card against the lists that do not, exactly as for the main deck. A
 * card forty per cent of the lists keep, whose lists win no more than the rest,
 * is a habit and not an answer: the cards nearly every list keeps still go in
 * first, and the rest of the ten goes to what the results back.
 */
export function suggestDeck(
  report: DeckCardsReport,
  mainSize = MAIN_SIZE,
  matchups: CardMatchups | null = null
): SuggestedDeck {
  if (report.baseline.decks === 0) return { main: [], side: [], mainCount: 0, sideCount: 0 }
  const evaluated = evaluateCards(report, matchups)

  const candidates = evaluated.main

  const pillars = candidates
    .filter((card) => card.inclusion >= PILLAR_INCLUSION)
    .sort((a, b) => b.inclusion - a.inclusion || (b.edge ?? 0) - (a.edge ?? 0))
  const floor = Math.max(MIN_DECKS, Math.ceil((report.baseline.decks * MIN_SHARE) / 100))
  const choices = candidates
    .filter((card) => card.inclusion < PILLAR_INCLUSION && card.decks >= floor)
    .sort((a, b) => (b.assured ?? 0) - (a.assured ?? 0) || b.inclusion - a.inclusion)

  const main: SuggestedCard[] = []
  let mainCount = 0
  const take = (card: SuggestedCard, reason: SuggestionReason) => {
    const room = mainSize - mainCount
    if (room <= 0) return
    const quantity = Math.min(card.quantity, room)
    main.push({ ...card, quantity, reason })
    mainCount += quantity
  }

  for (const card of pillars) take(card, 'pillar')
  for (const card of choices) take(card, (card.edge ?? 0) > 0 ? 'performer' : 'filler')

  // Short only when the archetype's lists hold too few distinct cards to fill
  // one: the best of what is there gets the remaining copies.
  for (const card of [...main].sort((a, b) => (b.assured ?? 0) - (a.assured ?? 0))) {
    if (mainCount >= mainSize) break
    const extra = Math.min(MAX_COPIES - card.quantity, mainSize - mainCount)
    if (extra <= 0) continue
    card.quantity += extra
    mainCount += extra
  }

  const inMain = new Map(main.map((card) => [card.name, card.quantity]))
  const side: SuggestedCard[] = []
  let sideCount = 0
  const sidePillars = evaluated.side
    .filter((card) => card.inclusion >= PILLAR_INCLUSION)
    .sort((a, b) => b.inclusion - a.inclusion || (b.assured ?? 0) - (a.assured ?? 0))
  const sideChoices = evaluated.side
    .filter((card) => card.inclusion < PILLAR_INCLUSION && card.decks >= floor)
    .sort((a, b) => (b.assured ?? 0) - (a.assured ?? 0) || b.inclusion - a.inclusion)

  for (const card of [...sidePillars, ...sideChoices]) {
    if (SIDE_SIZE - sideCount <= 0) break
    const room = Math.min(SIDE_SIZE - sideCount, MAX_COPIES - (inMain.get(card.name) ?? 0))
    if (room <= 0) continue
    const quantity = Math.min(card.quantity, room)
    side.push({
      ...card,
      quantity,
      reason:
        card.inclusion >= PILLAR_INCLUSION
          ? 'pillar'
          : (card.edge ?? 0) > 0
            ? 'performer'
            : 'filler',
    })
    sideCount += quantity
  }

  return { main, side, mainCount, sideCount }
}
