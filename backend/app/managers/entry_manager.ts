import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import Entry from '#models/entry'
import type Card from '#models/card'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals } from '#managers/filters'
import { baseArchetype } from '#constants/star_wars'

export type EntryCardEntry = {
  name: string
  quantity: number
  /** Null when the name matches no printing in the catalog. */
  card: {
    set: string
    number: string
    name: string
    subtitle: string | null
    type: string
    aspects: string[]
    arenas: string[]
    traits: string[]
    cost: number | null
    power: number | null
    hp: number | null
    rarity: string | null
    frontArt: string
    backArt: string | null
  } | null
}

export type EntryDetail = {
  id: number
  tournamentId: number
  playerName: string
  rank: number | null
  decklistUrl: string | null
  leader: string
  base: string
  aspect: string
  leaderCard: EntryCardEntry['card']
  baseCard: EntryCardEntry['card']
  mainDeck: EntryCardEntry[]
  sideboard: EntryCardEntry[]
  mainCount: number
  sideboardCount: number
}

export default class EntryManager extends ReadManager<typeof Entry> {
  protected model = Entry
  protected filters = [
    equals<typeof Entry>('tournamentId'),
    equals<typeof Entry>('playerId'),
    equals<typeof Entry>('leaderCardId'),
    equals<typeof Entry>('baseCardId'),
  ]

  protected preload(query: ModelQueryBuilderContract<typeof Entry, Entry>, context: QueryContext) {
    super.preload(query, context)
    query.preload('player').preload('leaderCard').preload('baseCard')
    if (context === 'get') query.preload('cards', (cards) => cards.preload('card'))
    return query
  }

  /**
   * One entry with its decklist resolved against the catalog, so the client can
   * group and order it without a second request or a join of its own.
   */
  async detail(id: number | string): Promise<EntryDetail> {
    const entry = await this.get(id)

    const zone = (name: 'main' | 'side') =>
      entry.cards
        .filter((slot) => slot.zone === name)
        .map((slot): EntryCardEntry => ({
          name: slot.name,
          quantity: slot.quantity,
          card: serializeCard(slot.card ?? null),
        }))

    const mainDeck = zone('main')
    const sideboard = zone('side')
    const count = (entries: EntryCardEntry[]) =>
      entries.reduce((sum, item) => sum + item.quantity, 0)

    return {
      id: entry.id,
      tournamentId: entry.tournamentId,
      playerName: entry.player?.name ?? '',
      rank: entry.rank,
      decklistUrl: entry.decklistUrl,
      leader: leaderLabel(entry),
      base: baseLabel(entry),
      aspect: entry.baseCard ? (entry.baseCard.aspects[0] ?? '') : entry.baseName.split(' ')[0],
      leaderCard: serializeCard(entry.leaderCard ?? null),
      baseCard: serializeCard(entry.baseCard ?? null),
      mainDeck,
      sideboard,
      mainCount: count(mainDeck),
      sideboardCount: count(sideboard),
    }
  }
}

/** The catalog's spelling when the card resolved, the scraped one otherwise. */
export function leaderLabel(entry: Entry): string {
  const card = entry.leaderCard
  if (!card) return entry.leaderName
  return card.subtitle ? `${card.name}, ${card.subtitle}` : card.name
}

export function baseLabel(entry: Entry): string {
  return entry.baseCard ? baseArchetype(entry.baseCard) : entry.baseName
}

export function serializeCard(card: Card | null): EntryCardEntry['card'] {
  if (!card) return null

  return {
    set: card.set,
    number: card.number,
    name: card.name,
    subtitle: card.subtitle,
    type: card.type,
    aspects: card.aspects,
    arenas: card.arenas,
    traits: card.traits,
    cost: card.cost,
    power: card.power,
    hp: card.hp,
    rarity: card.rarity,
    frontArt: card.frontArt,
    backArt: card.backArt,
  }
}
