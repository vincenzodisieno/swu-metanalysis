import type { DeckCardStats, DeckCardsReport } from '#managers/meta_manager'
import { shrinkage } from '#managers/meta_manager'

/** A legal main deck is fifty cards, and the field plays exactly fifty. */
export const MAIN_SIZE = 50
export const SIDE_SIZE = 10
export const MAX_COPIES = 3

/**
 * The share of lists past which a card is the archetype rather than a choice
 * inside it - the same line the archetype page draws its "core" band at.
 */
export const PILLAR_INCLUSION = 80

/**
 * A card one list ran is that player's idea, not something the field tried;
 * however well the list did, there is nothing to compare it against.
 */
export const MIN_DECKS = 2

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
}

export type SuggestedDeck = {
  main: SuggestedCard[]
  side: SuggestedCard[]
  mainCount: number
  sideCount: number
}

type Split = { games: number; winPercentage: number }

const successes = (split: Split) => (split.games * split.winPercentage) / 100

/**
 * The fifty and the ten an archetype's own results point at.
 *
 * Two passes, because the question has two halves. What the archetype is - the
 * cards nearly every list runs - is not up for a vote: those go in first, at
 * whatever count played best. What is left over is the choice the field is
 * still making, and those slots go to the cards whose lists beat the lists
 * without them, by the most, once each figure has been drawn toward the
 * archetype's average by as many games as the spread between cards says it
 * should be. That draw is what keeps a card from a single lucky weekend out of
 * the list: two lists and twenty games are pulled almost all the way back to
 * the average, three hundred games barely move.
 *
 * The copies follow the same rule inside one card: whichever count did best,
 * drawn toward the card's own rate, which in practice is the count most lists
 * run unless another one clearly did better.
 *
 * The sideboard is filled by how widely each card is kept there, because a
 * sideboard card's results are its matchups' results - it is brought in where
 * it is needed, and its rate says more about who it was brought in against than
 * about the card.
 */
/**
 * Every card of the archetype read the way the suggestion reads it: its share
 * of lists, its smoothed rate, its edge over the lists without it, and the
 * count that played best. Exported for the import page, which holds a pasted
 * list against exactly these numbers - two readings of one archetype that
 * disagreed would leave a reader trusting neither.
 */
export function evaluateCards(report: DeckCardsReport): {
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

  function evaluate(card: DeckCardStats, zone: 'main' | 'side'): SuggestedCard | null {
    const split = zoneOf(card, zone)
    if (!split || split.decks === 0) return null

    const rate = draw(successes(split), split.games, archetypeRate)
    const without = split.without
      ? draw(successes(split.without), split.without.games, archetypeRate)
      : null

    const counts = card.copies.filter((copy) => copy.zone === zone)
    const best = counts.reduce<{ quantity: number; score: number; decks: number } | null>(
      (top, copy) => {
        const score = draw(successes(copy), copy.games, rate)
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
      edge: without === null ? null : (rate - without) * 100,
    }
  }

  const all = (zone: 'main' | 'side') =>
    report.cards
      .map((card) => evaluate(card, zone))
      .filter((card): card is SuggestedCard => card !== null)

  return { main: all('main'), side: all('side') }
}

export function suggestDeck(report: DeckCardsReport): SuggestedDeck {
  if (report.baseline.decks === 0) return { main: [], side: [], mainCount: 0, sideCount: 0 }
  const evaluated = evaluateCards(report)

  const candidates = evaluated.main

  const pillars = candidates
    .filter((card) => card.inclusion >= PILLAR_INCLUSION)
    .sort((a, b) => b.inclusion - a.inclusion || (b.edge ?? 0) - (a.edge ?? 0))
  const choices = candidates
    .filter((card) => card.inclusion < PILLAR_INCLUSION && card.decks >= MIN_DECKS)
    .sort((a, b) => (b.edge ?? 0) - (a.edge ?? 0) || b.inclusion - a.inclusion)

  const main: SuggestedCard[] = []
  let mainCount = 0
  const take = (card: SuggestedCard, reason: SuggestionReason) => {
    const room = MAIN_SIZE - mainCount
    if (room <= 0) return
    const quantity = Math.min(card.quantity, room)
    main.push({ ...card, quantity, reason })
    mainCount += quantity
  }

  for (const card of pillars) take(card, 'pillar')
  for (const card of choices) take(card, (card.edge ?? 0) > 0 ? 'performer' : 'filler')

  // Short of fifty only when the archetype's lists hold too few distinct cards
  // to fill one: the best of what is there gets the remaining copies.
  for (const card of [...main].sort((a, b) => (b.edge ?? 0) - (a.edge ?? 0))) {
    if (mainCount >= MAIN_SIZE) break
    const extra = Math.min(MAX_COPIES - card.quantity, MAIN_SIZE - mainCount)
    if (extra <= 0) continue
    card.quantity += extra
    mainCount += extra
  }

  const inMain = new Map(main.map((card) => [card.name, card.quantity]))
  const side: SuggestedCard[] = []
  let sideCount = 0
  const sideCandidates = [...evaluated.side].sort(
    (a, b) => b.inclusion - a.inclusion || (b.edge ?? 0) - (a.edge ?? 0)
  )

  for (const card of sideCandidates) {
    const room = Math.min(SIDE_SIZE - sideCount, MAX_COPIES - (inMain.get(card.name) ?? 0))
    if (SIDE_SIZE - sideCount <= 0) break
    if (room <= 0) continue
    const quantity = Math.min(card.quantity, room)
    side.push({
      ...card,
      quantity,
      reason: card.inclusion >= PILLAR_INCLUSION ? 'pillar' : 'filler',
    })
    sideCount += quantity
  }

  return { main, side, mainCount, sideCount }
}
