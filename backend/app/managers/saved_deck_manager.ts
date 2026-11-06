import crypto from 'node:crypto'
import { Exception } from '@adonisjs/core/exceptions'
import SavedDeck from '#models/saved_deck'
import type User from '#models/user'
import DeckImportManager, { type DeckAnalysis } from '#managers/deck_import_manager'
import transactionService from '#services/transaction_service'
import type { ListFilter } from '#constants/list_query'
import type { ParsedDeck } from '#constants/decklist'
import {
  createSavedDeckValidator,
  shareSavedDeckValidator,
  updateSavedDeckValidator,
} from '#validators/deck'

export type SavedDeckEntry = {
  id: number
  name: string
  leaderName: string | null
  baseName: string | null
  mainCount: number
  sideCount: number
  /** Present while a link is out; the address is built from it on the page. */
  shareToken: string | null
  updatedAt: string | null
}

export type SavedDeckDetail = SavedDeckEntry & { source: string; analysis: DeckAnalysis }

/** What a shared link shows: the list and its reading, nothing about whose it is. */
export type SharedDeck = { name: string; analysis: DeckAnalysis }

const count = (slots: { quantity: number }[]) => slots.reduce((sum, slot) => sum + slot.quantity, 0)

/**
 * The lists a reader imported and kept.
 *
 * Nothing is edited here: a list is replaced by pasting it again, which is how
 * every deck tool hands one over and the only way to be sure the stored list
 * is the one the reader has. The reading against the meta is redone on every
 * visit, so a saved list keeps answering for this week rather than the week it
 * was saved in.
 */
export default class SavedDeckManager {
  async list(user: User): Promise<SavedDeckEntry[]> {
    const decks = await SavedDeck.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .orderBy('updatedAt', 'desc')
    return decks.map((deck) => this.entry(deck))
  }

  async get(user: User, id: number | string, filters: ListFilter[]): Promise<SavedDeckDetail> {
    const deck = await this.mine(user, id)
    return {
      ...this.entry(deck),
      source: deck.source,
      analysis: await new DeckImportManager().analyze(deck.cards, filters),
    }
  }

  async shared(token: string, filters: ListFilter[]): Promise<SharedDeck> {
    const deck = await SavedDeck.query({ client: transactionService.getTransaction() })
      .where('shareToken', token)
      .first()
    if (!deck) throw new Exception('No such list', { status: 404 })
    return { name: deck.name, analysis: await new DeckImportManager().analyze(deck.cards, filters) }
  }

  async create(user: User, payload: unknown): Promise<SavedDeckEntry> {
    const data = await createSavedDeckValidator.validate(payload)
    const parsed = await this.read(data.source)
    const deck = await SavedDeck.create(
      { userId: user.id, name: data.name, source: data.source, shareToken: null, ...parsed },
      { client: transactionService.getTransaction() }
    )
    return this.entry(deck)
  }

  async update(user: User, id: number | string, payload: unknown): Promise<SavedDeckEntry> {
    const data = await updateSavedDeckValidator.validate(payload)
    const deck = await this.mine(user, id)
    deck.merge({
      ...(data.name ? { name: data.name } : {}),
      ...(data.source ? { source: data.source, ...(await this.read(data.source)) } : {}),
    })
    await deck.useTransaction(transactionService.getTransaction()).save()
    return this.entry(deck)
  }

  /**
   * Shares or withdraws the link. A fresh token every time it is turned on: a
   * link handed out once and withdrawn does not come back to life.
   */
  async share(user: User, id: number | string, payload: unknown): Promise<SavedDeckEntry> {
    const { shared } = await shareSavedDeckValidator.validate(payload)
    const deck = await this.mine(user, id)
    deck.shareToken = shared ? crypto.randomBytes(18).toString('base64url') : null
    await deck.useTransaction(transactionService.getTransaction()).save()
    return this.entry(deck)
  }

  async remove(user: User, id: number | string): Promise<void> {
    const deck = await this.mine(user, id)
    await deck.useTransaction(transactionService.getTransaction()).delete()
  }

  /**
   * The paste read into names and counts, with the leader and the base taken
   * out of the main deck the way the analysis does it - so what is stored is
   * the list the reader was shown, not the raw lines.
   */
  private async read(source: string) {
    const importer = new DeckImportManager()
    const result = importer.parse(source)
    if (!result.ok) {
      throw new Exception(
        result.reason === 'empty' ? 'The list is empty' : 'The list could not be read',
        { status: 422 }
      )
    }
    // Only the reading of the list: the meta is asked when the list is opened.
    const analysis = await importer.analyze(result.deck, [], { compare: false })
    const cards: ParsedDeck = analysis.parsed
    return {
      cards,
      leaderName: analysis.leader?.name ?? null,
      baseName: analysis.base?.name ?? null,
      leaderCardId: analysis.leader?.card?.id ?? null,
      baseCardId: analysis.base?.card?.id ?? null,
    }
  }

  private entry(deck: SavedDeck): SavedDeckEntry {
    return {
      id: deck.id,
      name: deck.name,
      leaderName: deck.leaderName,
      baseName: deck.baseName,
      mainCount: count(deck.cards.main),
      sideCount: count(deck.cards.side),
      shareToken: deck.shareToken,
      updatedAt: deck.updatedAt?.toISO() ?? null,
    }
  }

  private async mine(user: User, id: number | string): Promise<SavedDeck> {
    const deck = await SavedDeck.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('userId', user.id)
      .first()
    if (!deck) throw new Exception('No such list', { status: 404 })
    return deck
  }
}
