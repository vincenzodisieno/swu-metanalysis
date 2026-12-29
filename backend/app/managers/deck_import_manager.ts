import Card from '#models/card'
import MetaManager from '#managers/meta_manager'
import DeckVerdictManager, {
  type DeckVerdict,
  type ListedCard,
} from '#managers/deck_verdict_manager'
import CardManager from '#managers/card_manager'
import CardMatchupManager from '#managers/card_matchups'
import { serializeCard, type EntryCardEntry } from '#managers/entry_manager'
import { evaluateCards, MAX_COPIES, PILLAR_INCLUSION } from '#managers/deck_suggestion'
import { swudbId, type SwudbDeck } from '#managers/deck_suggestion_manager'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import { baseArchetype, mainDeckSize } from '#constants/star_wars'
import { parseDecklist, type ParsedDeck, type ParsedSlot } from '#constants/decklist'
import type { ListFilter } from '#constants/list_query'

type CardSummary = NonNullable<EntryCardEntry['card']>

/** How a card of the list sits in its archetype. */
export type SlotStanding = 'pillar' | 'common' | 'rare' | 'unplayed'

/** Below this share a card is somebody's choice rather than the archetype's. */
export const COMMON_INCLUSION = 33

export type ImportedSlot = {
  /** The catalog's English label where the card resolved, the list's own text where not. */
  name: string
  quantity: number
  zone: 'main' | 'side'
  card: CardSummary | null
  swudbId: string | null
  /** Share of the archetype's lists running it in this zone, null with no archetype. */
  inclusion: number | null
  /** The count that did best among those lists. */
  typical: number | null
  edge: number | null
  standing: SlotStanding | null
}

export type DeckProblem = 'no_leader' | 'no_base' | 'main_short' | 'too_many_copies' | 'unresolved'

export type DeckAnalysis = {
  leader: { name: string; card: CardSummary | null } | null
  base: { name: string; card: CardSummary | null } | null
  /** The archetype the leader and base name, and how many lists it has in scope. */
  archetype: {
    leader: string
    base: string
    decks: number
    winPercentage: number
    /** The expansion compared with instead, when the chosen one had no lists of it. */
    widenedTo: string | null
  } | null
  main: ImportedSlot[]
  side: ImportedSlot[]
  mainCount: number
  sideCount: number
  /** What the base asks the main deck to hold; see mainDeckSize. */
  mainSize: number
  /** What nearly every list of the archetype runs and this one does not. */
  missingPillars: { name: string; card: CardSummary | null; inclusion: number; typical: number }[]
  /** Whether the list is ready for the scope's meta; null with nothing to judge it by. */
  verdict: DeckVerdict | null
  problems: DeckProblem[]
  unresolved: string[]
  swudb: SwudbDeck
  /** The list as names and counts, which is what is stored and what is exported. */
  parsed: ParsedDeck
}

const label = (card: Card) => (card.subtitle ? `${card.name} | ${card.subtitle}` : card.name)

export default class DeckImportManager {
  parse(source: string) {
    return parseDecklist(source)
  }

  /**
   * One pasted list held against its archetype.
   *
   * The cards are resolved first, the leader and the base taken out of the
   * main deck when the paste gave no headings, and the archetype named the way
   * the meta names it - so the comparison is with exactly the population the
   * archetype page shows, under the same scope.
   */
  async analyze(
    deck: ParsedDeck,
    filters: ListFilter[],
    { compare = true }: { compare?: boolean } = {}
  ): Promise<DeckAnalysis> {
    const resolved = await this.resolve([
      ...(deck.leader ? [deck.leader] : []),
      ...(deck.base ? [deck.base] : []),
      ...deck.main,
      ...deck.side,
    ])
    const cardOf = (slot: ParsedSlot) => resolved.get(slotKey(slot)) ?? null

    let leaderSlot = deck.leader
    let baseSlot = deck.base
    let main = deck.main
    // A paste with no headings: the leader and the base are among the cards.
    if (!leaderSlot) {
      const found = main.find((slot) => cardOf(slot)?.type === 'Leader')
      if (found) {
        leaderSlot = { ...found, quantity: 1 }
        main = main.filter((slot) => slot !== found)
      }
    }
    if (!baseSlot) {
      const found = main.find((slot) => cardOf(slot)?.type === 'Base')
      if (found) {
        baseSlot = { ...found, quantity: 1 }
        main = main.filter((slot) => slot !== found)
      }
    }

    const leaderCard = leaderSlot ? cardOf(leaderSlot) : null
    const baseCard = baseSlot ? cardOf(baseSlot) : null
    const translated = await this.withTranslations([...resolved.values()])
    const summary = (card: Card | null) =>
      card ? serializeCard(translated.get(card.id) ?? card) : null

    const leaderLabel = leaderCard
      ? `${leaderCard.name}${leaderCard.subtitle ? `, ${leaderCard.subtitle}` : ''}`
      : null
    const baseLabel = baseCard ? baseArchetype(baseCard) : null

    const meta = new MetaManager()
    let scope = filters
    let widened: string | null = null
    let report =
      compare && leaderLabel && baseLabel
        ? await meta.getDeckCards(leaderLabel, baseLabel, scope)
        : null
    /*
     * Nothing in the chosen expansion: the list is from another meta. Held
     * against the last expansion its archetype was played in instead, and the
     * page says so - an empty comparison answers a question nobody asked.
     */
    if (report && report.baseline.decks === 0 && leaderLabel && baseLabel) {
      const asked = filters.find((filter) => filter.field === 'set')?.value
      const latest = asked ? await meta.getLatestSetFor(leaderLabel, baseLabel, filters) : null
      if (latest && latest !== asked) {
        scope = [
          ...filters.filter((filter) => filter.field !== 'set'),
          { field: 'set', operator: 'eq', value: latest },
        ]
        widened = latest
        report = await meta.getDeckCards(leaderLabel, baseLabel, scope)
      }
    }
    const known = report && report.baseline.decks > 0 ? report : null
    const matchups =
      known && leaderLabel && baseLabel
        ? await new CardMatchupManager().forArchetype(leaderLabel, baseLabel, scope)
        : null
    const evaluated = known ? evaluateCards(known, matchups) : { main: [], side: [] }
    const byKey = (zone: 'main' | 'side') =>
      new Map(evaluated[zone].map((card) => [cardKey(card.name), card]))
    const stats = { main: byKey('main'), side: byKey('side') }

    const imported = (slot: ParsedSlot, zone: 'main' | 'side'): ImportedSlot => {
      const card = cardOf(slot)
      const name = card ? label(card) : (slot.name ?? slot.id ?? '')
      const stat = stats[zone].get(cardKey(name)) ?? null
      return {
        name,
        quantity: slot.quantity,
        zone,
        card: summary(card),
        swudbId: swudbId(card),
        inclusion: known ? (stat?.inclusion ?? 0) : null,
        typical: stat?.quantity ?? null,
        edge: stat?.edge ?? null,
        standing: !known
          ? null
          : !stat
            ? 'unplayed'
            : stat.inclusion >= PILLAR_INCLUSION
              ? 'pillar'
              : stat.inclusion >= COMMON_INCLUSION
                ? 'common'
                : 'rare',
      }
    }

    const mainSlots = main.map((slot) => imported(slot, 'main'))
    const sideSlots = deck.side.map((slot) => imported(slot, 'side'))
    const inList = new Set(mainSlots.map((slot) => cardKey(slot.name)))

    const pillars = evaluated.main.filter(
      (card) => card.inclusion >= PILLAR_INCLUSION && !inList.has(cardKey(card.name))
    )
    const pillarCards = await new CardManager().resolveByName(pillars.map((card) => card.name))
    const pillarTranslated = await this.withTranslations([...pillarCards.values()])

    const copies = new Map<string, number>()
    for (const slot of [...mainSlots, ...sideSlots]) {
      const key = cardKey(slot.name)
      copies.set(key, (copies.get(key) ?? 0) + slot.quantity)
    }
    const mainCount = mainSlots.reduce((sum, slot) => sum + slot.quantity, 0)
    const mainSize = mainDeckSize(baseCard)
    const unresolved = [leaderSlot, baseSlot, ...main, ...deck.side]
      .filter((slot): slot is ParsedSlot => slot !== null && !cardOf(slot))
      .map((slot) => slot.name ?? slot.id ?? '')

    const problems: DeckProblem[] = []
    if (!leaderCard) problems.push('no_leader')
    if (!baseCard) problems.push('no_base')
    if (mainCount < mainSize) problems.push('main_short')
    if ([...copies.values()].some((count) => count > MAX_COPIES)) problems.push('too_many_copies')
    if (unresolved.length > 0) problems.push('unresolved')

    const listed: ListedCard[] = main.flatMap((slot) => {
      const card = cardOf(slot)
      return card ? [{ name: label(card), key: card.key, quantity: slot.quantity }] : []
    })
    const verdict =
      known && leaderLabel && baseLabel
        ? await new DeckVerdictManager().judge({
            leader: leaderLabel,
            base: baseLabel,
            filters: scope,
            main: listed,
            mainSize,
            evaluated: evaluated.main,
            archetypeLists: known.baseline.decks,
          })
        : null

    const entries = (slots: ImportedSlot[]) =>
      slots.flatMap((slot) => (slot.swudbId ? [{ id: slot.swudbId, count: slot.quantity }] : []))
    const leaderId = swudbId(leaderCard)
    const baseId = swudbId(baseCard)

    return {
      leader: leaderSlot
        ? {
            name: leaderCard ? label(leaderCard) : (leaderSlot.name ?? ''),
            card: summary(leaderCard),
          }
        : null,
      base: baseSlot
        ? { name: baseCard ? label(baseCard) : (baseSlot.name ?? ''), card: summary(baseCard) }
        : null,
      archetype:
        known && leaderLabel && baseLabel
          ? {
              leader: leaderLabel,
              base: baseLabel,
              decks: known.baseline.decks,
              winPercentage: known.baseline.winPercentage,
              widenedTo: widened,
            }
          : null,
      main: mainSlots,
      side: sideSlots,
      mainCount,
      sideCount: sideSlots.reduce((sum, slot) => sum + slot.quantity, 0),
      mainSize,
      missingPillars: pillars.map((card) => {
        const printing = pillarCards.get(cardKey(card.name)) ?? null
        return {
          name: card.name,
          card: printing ? serializeCard(pillarTranslated.get(printing.id) ?? printing) : null,
          inclusion: card.inclusion,
          typical: card.quantity,
        }
      }),
      verdict,
      problems,
      unresolved,
      swudb: {
        metadata: {
          name: leaderLabel && baseLabel ? `${leaderLabel} - ${baseLabel}` : 'Imported list',
          author: 'Starflash',
        },
        leader: leaderId ? { id: leaderId, count: 1 } : null,
        base: baseId ? { id: baseId, count: 1 } : null,
        deck: entries(mainSlots),
        sideboard: entries(sideSlots),
      },
      parsed: {
        leader: leaderSlot
          ? { name: leaderCard ? label(leaderCard) : leaderSlot.name, id: null, quantity: 1 }
          : null,
        base: baseSlot
          ? { name: baseCard ? label(baseCard) : baseSlot.name, id: null, quantity: 1 }
          : null,
        main: mainSlots.map((slot) => ({ name: slot.name, id: null, quantity: slot.quantity })),
        side: sideSlots.map((slot) => ({ name: slot.name, id: null, quantity: slot.quantity })),
      },
    }
  }

  /** Every slot's card, by name through `cardKey` and by swudb id through the printings. */
  private async resolve(slots: ParsedSlot[]): Promise<Map<string, Card>> {
    const result = new Map<string, Card>()

    const names = slots.flatMap((slot) => (slot.name ? [slot.name] : []))
    if (names.length > 0) {
      for (const [key, card] of await new CardManager().resolveByName(names)) result.set(key, card)
    }

    const ids = [...new Set(slots.flatMap((slot) => (slot.id ? [normalId(slot.id)] : [])))]
    if (ids.length > 0) {
      const trx = transactionService.getTransaction()
      const rows = await trx.rawQuery<{ rows: { id: string; card_id: number }[] }>(
        `select distinct on (code) code as id, card_id from (
           select upper(v.set) || '_' || ltrim(v.number, '0') as code, v.card_id, v.id as vid
           from card_variants v
         ) printings
         where code = any(?)
         order by code, vid`,
        [ids]
      )
      const cards = await Card.query({ client: trx }).whereIn(
        'id',
        rows.rows.map((row) => row.card_id)
      )
      const byId = new Map(cards.map((card) => [card.id, card]))
      for (const row of rows.rows) {
        const card = byId.get(row.card_id)
        if (card) result.set(`id:${row.id}`, card)
      }
    }

    return result
  }

  private async withTranslations(cards: Card[]): Promise<Map<number, Card>> {
    const ids = [...new Set(cards.map((card) => card.id))]
    if (ids.length === 0 || localeService.isBase()) return new Map()
    const rows = await Card.query({ client: transactionService.getTransaction() })
      .whereIn('id', ids)
      .preload('translations', (translations) => translations.where('locale', localeService.get()))
    return new Map(rows.map((card) => [card.id, card]))
  }
}

/** `SOR_042` and `sor_42` are the same printing. */
const normalId = (id: string) => {
  const [set, number] = id.toUpperCase().split('_')
  return `${set}_${String(Number(number))}`
}

const slotKey = (slot: ParsedSlot) =>
  slot.id ? `id:${normalId(slot.id)}` : cardKey(slot.name ?? '')
