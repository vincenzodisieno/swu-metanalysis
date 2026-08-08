import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import Card from '#models/card'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import type { ModifierMap } from '#managers/modifiers'
import { equals } from '#managers/filters'
import transactionService from '#services/transaction_service'
import { cardKey, cardNameKey } from '#constants/cards'
import { baseArchetype, SET_IN_ORDER, type SwuSet } from '#constants/star_wars'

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
  /** Leader, Base, Unit, Event, Upgrade. */
  t: string
}

export default class CardManager extends ReadManager<typeof Card> {
  protected model = Card
  protected filters = [equals<typeof Card>('set'), equals<typeof Card>('type')]

  protected modifiers: ModifierMap = {
    name: { column: 'name', operators: ['contains'], sortable: true },
    set: { column: 'set', operators: ['eq', 'in'], sortable: true },
    type: { column: 'type', operators: ['eq', 'in'], sortable: true },
    rarity: { column: 'rarity', operators: ['eq', 'in'], sortable: true },
    cost: { column: 'cost', operators: ['eq', 'gte', 'lte', 'between'], sortable: true },
  }

  protected preload(query: ModelQueryBuilderContract<typeof Card, Card>, context: QueryContext) {
    super.preload(query, context)

    // Collector order. `number` is a string because a handful of printings are
    // not plain integers, so it is padded rather than cast: unpadded, card 10
    // sorts before card 2.
    if (context === 'list') {
      query.orderBy('set', 'asc').orderByRaw("lpad(number, 4, '0') asc")
    }
    return query
  }

  /**
   * One row per printing, keyed by set + number, keeping only the Normal
   * variant: swu-db also returns Hyperspace and Showcase printings of the same
   * card, which share a name and would make a name lookup ambiguous.
   */
  async importSet(set: string): Promise<{ imported: number; skipped: number; cards: string[] }> {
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
        key: cardKey(card.Name!, card.Subtitle),
        nameKey: cardKey(card.Name!),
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

    return {
      imported: rows.length,
      skipped: cards.length - rows.length,
      cards: rows.map(
        (row) => `${row.number} ${row.name}${row.subtitle ? ` | ${row.subtitle}` : ''}`
      ),
    }
  }

  static get sets(): readonly string[] {
    return SET_IN_ORDER
  }

  /**
   * Resolves raw decklist and standings names against the catalog, keyed by the
   * normalised form so the caller can look up with `cardKey(name)`.
   *
   * `key` carries the subtitle and `name_key` does not; a decklist writes it
   * either way, so both are matched and the fuller one wins. Names that reach
   * no printing are simply absent from the map.
   *
   * A label whose subtitle reaches nothing is then retried on the name alone,
   * and only when that name reaches a single card: swu-db's own subtitles
   * carry typos, and a leader played by sixty people should not sit outside
   * the catalog because the catalog spells its subtitle wrong.
   */
  async resolveByName(names: string[]): Promise<Map<string, Card>> {
    const labels = [...new Set(names)].filter((name) => cardKey(name))
    const keys = [...new Set(labels.map((name) => cardKey(name)))]
    const nameKeys = [...new Set(labels.map((name) => cardNameKey(name)).filter(Boolean))]
    if (keys.length === 0) return new Map()

    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx })
      .whereIn('key', keys)
      .orWhereIn('nameKey', [...keys, ...nameKeys])

    const byKey = new Map<string, Card>()
    for (const card of cards) {
      if (!byKey.has(card.key)) byKey.set(card.key, card)
    }
    for (const card of cards) {
      if (!byKey.has(card.nameKey)) byKey.set(card.nameKey, card)
    }

    const cardsPerName = new Map<string, Set<string>>()
    for (const card of cards) {
      const keysUnderName = cardsPerName.get(card.nameKey) ?? new Set<string>()
      keysUnderName.add(card.key)
      cardsPerName.set(card.nameKey, keysUnderName)
    }

    for (const label of labels) {
      const key = cardKey(label)
      if (byKey.has(key)) continue
      const nameKey = cardNameKey(label)
      if (cardsPerName.get(nameKey)?.size !== 1) continue
      const card = byKey.get(nameKey)
      if (card) byKey.set(key, card)
    }

    return byKey
  }

  /**
   * A compact index the frontend fetches once and keeps in memory: a decklist
   * view renders sixty cards, and a request per card would be absurd. Image
   * URLs are not stored here because they are derivable from set and number.
   *
   * A name is not unique. Dozens of characters exist as both a Leader and a
   * Unit - Ahsoka Tano, Boba Fett - and "Vigilance" is an Event with no Base
   * of that name at all, even though it is one of the aspect buckets our base
   * column uses. So every printing that a key can reach is emitted, and the
   * caller says which type it wants; picking the first match here would show
   * the unit where the leader belongs.
   */
  async artIndex(): Promise<CardArtEntry[]> {
    const trx = transactionService.getTransaction()
    const cards = await Card.query({ client: trx }).select(
      'set',
      'number',
      'key',
      'nameKey',
      'type',
      'backArt'
    )

    /*
     * A name without its subtitle is only usable where it reaches one card.
     * Two leaders are called Chancellor Palpatine, and emitting the first of
     * them under the bare name meant a lookup that fell back to it drew the
     * wrong one - which is worse than drawing nothing. Reprints of the same
     * card are not a collision: they share the full key too.
     */
    const cardsPerName = new Map<string, Set<string>>()
    for (const card of cards) {
      const slot = `${card.nameKey}|${card.type}`
      const keys = cardsPerName.get(slot) ?? new Set<string>()
      keys.add(card.key)
      cardsPerName.set(slot, keys)
    }

    const seen = new Set<string>()
    const entries: CardArtEntry[] = []
    for (const card of cards) {
      for (const key of [card.key, card.nameKey]) {
        // One printing per key per type is enough to draw a picture.
        const dedupe = `${key}|${card.type}`
        if (!key || seen.has(dedupe)) continue
        if (key === card.nameKey && (cardsPerName.get(dedupe)?.size ?? 0) > 1) continue
        seen.add(dedupe)
        entries.push({
          k: key,
          set: card.set,
          number: card.number,
          back: card.backArt !== null,
          t: card.type,
        })
      }
    }

    entries.push(...(await this.genericBaseArt(seen)))

    return entries
  }

  /**
   * Stand-in art for the aspect buckets the base column uses.
   *
   * A deck on a generic base is identified by its aspect rather than by the
   * base it happened to play, so "Vigilance" and "Command Force" are archetype
   * names with no printing behind them - nothing in the index above can reach
   * them, and every generic deck was left with a blank tile where the other
   * decks show a card.
   *
   * Any common base of that aspect is an honest picture of what such a deck
   * played, so one stands in for the whole bucket: the earliest by release,
   * which keeps the choice stable between imports. Emitted under the bucket's
   * own key and type Base, so the base column resolves it with no idea that
   * the name it asked for was never printed.
   */
  private async genericBaseArt(seen: Set<string>): Promise<CardArtEntry[]> {
    const trx = transactionService.getTransaction()
    const commons = await Card.query({ client: trx })
      .where('type', 'Base')
      .where('rarity', 'Common')
      .select('set', 'number', 'name', 'rarity', 'aspects', 'backArt')

    const order = (card: Card) =>
      `${String(SET_IN_ORDER.indexOf(card.set as SwuSet)).padStart(3, '0')}${card.number.padStart(4, '0')}`

    const byArchetype = new Map<string, Card>()
    for (const card of commons) {
      const archetype = baseArchetype(card)
      const chosen = byArchetype.get(archetype)
      if (!chosen || order(card) < order(chosen)) byArchetype.set(archetype, card)
    }

    const entries: CardArtEntry[] = []
    for (const [archetype, card] of byArchetype) {
      const key = cardKey(archetype)
      const dedupe = `${key}|Base`
      // A bucket whose name is also a printed base keeps the printing.
      if (!key || seen.has(dedupe)) continue
      seen.add(dedupe)
      entries.push({
        k: key,
        set: card.set,
        number: card.number,
        back: card.backArt !== null,
        t: 'Base',
      })
    }

    return entries
  }
}
