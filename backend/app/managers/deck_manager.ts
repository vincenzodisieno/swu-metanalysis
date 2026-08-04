import Deck from '#models/deck'
import Card from '#models/card'
import ReadManager from '#managers/read_manager'
import { equals, search } from '#managers/filters'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import db from '@adonisjs/lucid/services/db'

export type DeckCardEntry = {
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

export type DeckDetail = {
  id: number
  url: string
  leader: string
  base: string
  leaderCard: DeckCardEntry['card']
  baseCard: DeckCardEntry['card']
  mainDeck: DeckCardEntry[]
  sideboard: DeckCardEntry[]
  mainCount: number
  sideboardCount: number
}

export default class DeckManager extends ReadManager<typeof Deck> {
  protected model = Deck
  protected filters = [
    equals<typeof Deck>('leader'),
    equals<typeof Deck>('base'),
    search<typeof Deck>(['leader', 'base']),
  ]

  /**
   * A decklist with every card resolved against the catalog, so the client can
   * group and order it without a second request or a join of its own.
   */
  async detail(id: number | string): Promise<DeckDetail> {
    const deck = await this.get(id)

    const names = [
      deck.leader,
      deck.base,
      ...deck.mainDeck.map((entry) => entry.name),
      ...deck.sideboard.map((entry) => entry.name),
    ]
    const byKey = await this.cardsByKey(names)

    const resolve = (name: string) => byKey.get(cardKey(name)) ?? null
    const entry = (item: { name: string; quantity: number }): DeckCardEntry => ({
      name: item.name,
      quantity: item.quantity,
      card: resolve(item.name),
    })

    return {
      id: deck.id,
      url: deck.url,
      leader: deck.leader,
      base: deck.base,
      leaderCard: resolve(deck.leader),
      baseCard: resolve(deck.base),
      mainDeck: deck.mainDeck.map(entry),
      sideboard: deck.sideboard.map(entry),
      mainCount: deck.mainDeck.reduce((sum, item) => sum + item.quantity, 0),
      sideboardCount: deck.sideboard.reduce((sum, item) => sum + item.quantity, 0),
    }
  }

  /**
   * Looks cards up on the normalised key rather than the raw name: a decklist
   * writes "Kelleran Beq | The Sabered Hand" where the catalog keeps Name and
   * Subtitle apart. The expression mirrors cardKey() so both sides agree.
   */
  private async cardsByKey(names: string[]): Promise<Map<string, DeckCardEntry['card']>> {
    const keys = [...new Set(names.map((name) => cardKey(name)).filter(Boolean))]
    if (keys.length === 0) return new Map()

    const trx = transactionService.getTransaction()
    const rows = await Card.query({ client: trx }).whereIn(
      db.raw(
        `trim(regexp_replace(lower(name || ' ' || coalesce(subtitle, '')), '[^a-z0-9]+', ' ', 'g'))`
      ),
      keys
    )

    const byKey = new Map<string, DeckCardEntry['card']>()
    for (const card of rows) {
      const key = cardKey(card.name, card.subtitle)
      if (!byKey.has(key)) {
        byKey.set(key, {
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
        })
      }
    }
    return byKey
  }
}
