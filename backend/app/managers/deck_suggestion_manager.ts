import Card from '#models/card'
import MetaManager from '#managers/meta_manager'
import CardManager from '#managers/card_manager'
import CardMatchupManager from '#managers/card_matchups'
import { serializeCard } from '#managers/entry_manager'
import { suggestDeck, type SuggestedCard } from '#managers/deck_suggestion'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import type { ListFilter } from '#constants/list_query'
import { cardKey } from '#constants/cards'
import { mainDeckSize } from '#constants/star_wars'
import type { EntryCardEntry } from '#managers/entry_manager'

type CardSummary = NonNullable<EntryCardEntry['card']>

export type SuggestedSlot = SuggestedCard & {
  card: CardSummary | null
  /** As swudb writes it, `SOR_042`; null where the name matched no printing. */
  swudbId: string | null
}

/** The JSON swudb exports and imports, which melee and Karabast read too. */
export type SwudbDeck = {
  metadata: { name: string; author: string }
  leader: { id: string; count: 1 } | null
  base: { id: string; count: 1 } | null
  deck: { id: string; count: number }[]
  sideboard: { id: string; count: number }[]
}

export type DeckSuggestion = {
  leader: string
  base: string
  /** The lists the suggestion was read off, which is how far it can be trusted. */
  decks: number
  winPercentage: number
  leaderCard: CardSummary | null
  baseCard: CardSummary | null
  main: SuggestedSlot[]
  side: SuggestedSlot[]
  mainCount: number
  sideCount: number
  /** What the base asks the main deck to hold; see mainDeckSize. */
  mainSize: number
  swudb: SwudbDeck
  /** Names no printing answered for, which the swudb export therefore leaves out. */
  unresolved: string[]
}

/**
 * The printing's id as swudb spells it: set, underscore, the collector number
 * padded to three. The printing is the oldest expansion one, which is the id
 * every deck site resolves.
 */
export const swudbId = (card: { set: string; number: string } | null): string | null =>
  card ? `${card.set.toUpperCase()}_${card.number.padStart(3, '0')}` : null

export default class DeckSuggestionManager {
  async suggest(leader: string, base: string, filters: ListFilter[]): Promise<DeckSuggestion> {
    // One after the other: they all run on the request's single connection.
    const meta = new MetaManager()
    const report = await meta.getDeckCards(leader, base, filters)
    const matchups = await new CardMatchupManager().forArchetype(leader, base, filters)
    const printings = await meta.getArchetypePrintings(leader, base, filters)
    const identity = await this.cards([printings.leaderCardId, printings.baseCardId])
    const mainSize = mainDeckSize(identity.find((card) => card.id === printings.baseCardId))
    const deck = suggestDeck(report, mainSize, matchups)

    const names = [...deck.main, ...deck.side].map((slot) => slot.name)
    const resolved = await new CardManager().resolveByName(names)
    const translated = await this.withTranslations([...resolved.values(), ...identity])

    const slot = (card: SuggestedCard): SuggestedSlot => {
      // Keyed by the normalised name, the way every resolution in the app is.
      const printing = resolved.get(cardKey(card.name))
      const shown = printing ? (translated.get(printing.id) ?? printing) : null
      return { ...card, card: serializeCard(shown), swudbId: swudbId(printing ?? null) }
    }

    const main = deck.main.map(slot)
    const side = deck.side.map(slot)
    const leaderCard = printings.leaderCardId ? translated.get(printings.leaderCardId) : null
    const baseCard = printings.baseCardId ? translated.get(printings.baseCardId) : null

    const entries = (slots: SuggestedSlot[]) =>
      slots.flatMap((entry) =>
        entry.swudbId ? [{ id: entry.swudbId, count: entry.quantity }] : []
      )
    const leaderId = swudbId(leaderCard ?? null)
    const baseId = swudbId(baseCard ?? null)

    return {
      leader,
      base,
      decks: report.baseline.decks,
      winPercentage: report.baseline.winPercentage,
      leaderCard: serializeCard(leaderCard ?? null),
      baseCard: serializeCard(baseCard ?? null),
      main,
      side,
      mainCount: deck.mainCount,
      sideCount: deck.sideCount,
      mainSize,
      swudb: {
        metadata: { name: `${leader} - ${base}`, author: 'Starflash' },
        leader: leaderId ? { id: leaderId, count: 1 } : null,
        base: baseId ? { id: baseId, count: 1 } : null,
        deck: entries(main),
        sideboard: entries(side),
      },
      unresolved: [...main, ...side].filter((entry) => !entry.swudbId).map((entry) => entry.name),
    }
  }

  private async cards(ids: (number | null)[]): Promise<Card[]> {
    const wanted = ids.filter((id): id is number => id !== null)
    if (wanted.length === 0) return []
    return Card.query({ client: transactionService.getTransaction() }).whereIn('id', wanted)
  }

  /** The same cards with the reader's translation loaded, for serializeCard. */
  private async withTranslations(cards: Card[]): Promise<Map<number, Card>> {
    const ids = [...new Set(cards.map((card) => card.id))]
    if (ids.length === 0) return new Map()
    const query = Card.query({ client: transactionService.getTransaction() }).whereIn('id', ids)
    if (!localeService.isBase()) {
      query.preload('translations', (translations) =>
        translations.where('locale', localeService.get())
      )
    }
    const loaded = await query
    return new Map(loaded.map((card) => [card.id, card]))
  }
}
