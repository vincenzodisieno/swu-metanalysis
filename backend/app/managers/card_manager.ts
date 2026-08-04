import Card from '#models/card'
import ReadManager from '#managers/read_manager'
import { equals, search } from '#managers/filters'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import { SET_IN_ORDER } from '#constants/star_wars'

const SWU_DB_API = 'https://api.swu-db.com'

type SwuDbCard = {
  Set?: string
  Number?: string
  Name?: string
  Subtitle?: string
  Type?: string
  Aspects?: string[]
  Arenas?: string[]
  Traits?: string[]
  Cost?: number | string
  Power?: number | string
  HP?: number | string
  Rarity?: string
  FrontArt?: string
  BackArt?: string
  VariantType?: string
}

/** swu-db sends these as strings on some cards and numbers on others. */
function asNumber(value: number | string | undefined): number | null {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export type CardArtEntry = {
  /** Normalised lookup key, see #constants/cards. */
  k: string
  set: string
  number: string
  /** Leaders are double-sided; the deployed side lives at <number>-b. */
  back: boolean
}

export default class CardManager extends ReadManager<typeof Card> {
  protected model = Card
  protected filters = [
    equals<typeof Card>('set'),
    equals<typeof Card>('type'),
    search<typeof Card>(['name', 'subtitle']),
  ]

  /**
   * One row per printing, keyed by set + number, keeping only the Normal
   * variant: swu-db also returns Hyperspace and Showcase printings of the same
   * card, which share a name and would make a name lookup ambiguous.
   */
  async importSet(set: string): Promise<{ imported: number; skipped: number }> {
    const response = await fetch(`${SWU_DB_API}/cards/${set.toLowerCase()}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) throw new Error(`swu-db returned HTTP ${response.status} for set ${set}`)

    const payload = (await response.json()) as { data?: SwuDbCard[] }
    const cards = payload.data ?? []

    const rows = cards
      .filter((card) => (card.VariantType ?? 'Normal') === 'Normal')
      .filter((card) => card.Set && card.Number && card.Name && card.FrontArt)
      .map((card) => ({
        set: card.Set!,
        number: card.Number!,
        name: card.Name!,
        subtitle: card.Subtitle ?? null,
        type: card.Type ?? 'Unknown',
        aspects: card.Aspects ?? [],
        arenas: card.Arenas ?? [],
        traits: card.Traits ?? [],
        cost: asNumber(card.Cost),
        power: asNumber(card.Power),
        hp: asNumber(card.HP),
        rarity: card.Rarity ?? null,
        frontArt: card.FrontArt!,
        backArt: card.BackArt ?? null,
      }))

    if (rows.length > 0) {
      const trx = transactionService.getTransaction()
      await Card.updateOrCreateMany(['set', 'number'], rows, { client: trx })
    }

    return { imported: rows.length, skipped: cards.length - rows.length }
  }

  static get sets(): readonly string[] {
    return SET_IN_ORDER
  }

  /**
   * A compact index the frontend fetches once and keeps in memory: a decklist
   * view renders sixty cards, and a request per card would be absurd. Image
   * URLs are not stored here because they are derivable from set and number.
   */
  async artIndex(): Promise<CardArtEntry[]> {
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx }).select(
      'set',
      'number',
      'name',
      'subtitle',
      'backArt'
    )

    const byKey = new Map<string, CardArtEntry>()
    for (const card of cards) {
      for (const key of [cardKey(card.name, card.subtitle), cardKey(card.name)]) {
        if (!key || byKey.has(key)) continue
        byKey.set(key, {
          k: key,
          set: card.set,
          number: card.number,
          back: card.backArt !== null,
        })
      }
    }

    return [...byKey.values()]
  }
}
