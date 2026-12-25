import db from '@adonisjs/lucid/services/db'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { levelRankSql, thresholdSql } from '#constants/event_levels'
import Entry from '#models/entry'
import Match from '#models/match'
import type Card from '#models/card'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import { PLACEMENT_FIELD, decodeListQuery, type ListSort } from '#constants/list_query'
import { applyListQuery } from '#managers/modifiers'
import { wantedCards } from '#managers/card_scope'
import { baseArchetype, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import {
  DEFAULT_VARIANT,
  DISPLAY_CURRENCY,
  headlinePrice,
  type PriceSource,
} from '#constants/prices'
import { matchResult, type DeckState, type MatchRecord, type MatchResult } from '#constants/matches'
import CurrencyManager from '#managers/currency_manager'
import transactionService from '#services/transaction_service'
import localeService from '#services/locale_service'

export type EntryCardEntry = {
  name: string
  quantity: number
  /** Null when the name matches no printing in the catalog. */
  card: {
    id: number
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

/**
 * At the cheapest finish. `missing` counts the unpriced slots: the total is off by
 * an unknown amount when it is not zero, so the reader must be told.
 */
export type EntryCost = {
  currency: string
  source: PriceSource
  main: number
  sideboard: number
  total: number
  missing: number
}

export type EntrySummary = {
  id: number
  playerId: number
  playerName: string
  rank: number | null
  leader: string
  base: string
  aspect: string
  cardCount: number
  /** Byes out. Null where the event published standings and no pairings. */
  record: MatchRecord | null
  decklistUrl: string | null
  tournament: {
    id: number
    name: string
    /** A calendar day, sent as YYYY-MM-DD so no zone can shift it in transit. */
    date: string | null
    format: string
    set: string
    country: string
    players: number
    /** Until then the entry's rank is its place after the last closed round. */
    finished: boolean
  }
}

/**
 * Read off this entry's perspective row, not the `original` one: it already has the
 * score and verdict the right way round, where the canonical row would need flipping.
 */
export type EntryRunMatch = {
  round: string
  result: MatchResult
  wins: number
  losses: number
  draws: number
  /** Null on a bye. */
  opponent: {
    entryId: number
    playerId: number
    playerName: string
    leader: string
    base: string
    aspect: string
    rank: number | null
  } | null
}

export type EntryDetail = {
  id: number
  playerId: number
  playerName: string
  rank: number | null
  decklistUrl: string | null
  deckState: DeckState
  tournament: EntrySummary['tournament']
  leader: string
  base: string
  aspect: string
  leaderCard: EntryCardEntry['card']
  baseCard: EntryCardEntry['card']
  mainDeck: EntryCardEntry[]
  sideboard: EntryCardEntry[]
  mainCount: number
  sideboardCount: number
  /** Null until a price import has run for the sets the list is built from. */
  cost: EntryCost | null
  /** In play order. Empty when the event published standings but no pairings. */
  run: EntryRunMatch[]
  record: MatchRecord
}

/** Reads the `base_cards` join that preload() adds to list queries. */
const BASE_ARCHETYPE_EXPRESSION = baseArchetypeSql('base_cards', 'entries.base_name')

/**
 * Not `leaderCardId`: two printings of one leader are one archetype, and the meta
 * table groups by this label, so filtering by id would list only a subset.
 */
const LEADER_LABEL_EXPRESSION = leaderLabelSql('leader_cards', 'entries.leader_name')

/** Correlated, because it is only ever read for the page of lists in front of somebody. */
const ENTRY_RECORD = `(
  select case when count(*) = 0 then null else json_build_object(
           'wins', count(*) filter (where m.winner = 'player'),
           'losses', count(*) filter (where m.winner = 'opponent'),
           'draws', count(*) filter (where m.winner = 'draw')
         ) end
  from matches m
  where m.entry_id = entries.id and m.opponent_entry_id is not null
) as "record"`

export type EntriesSummary = {
  entries: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Raw, not smoothed: these are the lists themselves, not an estimate. */
  winPercentage: number | null
}

export default class EntryManager extends ReadManager<typeof Entry> {
  protected model = Entry
  protected filters = [
    equals<typeof Entry>('tournamentId'),
    equals<typeof Entry>('playerId'),
    equals<typeof Entry>('leaderCardId'),
    equals<typeof Entry>('baseCardId'),
  ]

  /** Tournament columns are reachable through the join preload() adds on 'list'. */
  protected modifiers: ModifierMap = {
    set: { column: 'tournaments.set', operators: ['eq', 'in'], sortable: true },
    format: { column: 'tournaments.format', operators: ['eq', 'in'] },
    country: { column: 'tournaments.country', operators: ['eq', 'in'] },
    type: { column: 'tournaments.type', operators: ['eq', 'in'] },
    level: {
      column: 'tournaments.type',
      operators: ['eq', 'gte'],
      where: (query, filter) => {
        if (typeof filter.value !== 'string' || filter.value === '') return
        query.whereRaw(`${levelRankSql('tournaments')} >= ${thresholdSql('?')}`, [filter.value])
      },
    },
    date: { column: 'tournaments.date', operators: ['gte', 'lte', 'between'], sortable: true },
    // A ceiling (top 16 contains top 8), and only on finished events: a running
    // event's table is just its latest round.
    // `eq` too: it is what the filter bar writes for any single choice.
    [PLACEMENT_FIELD]: {
      column: 'entries.rank',
      operators: ['eq', 'lte'],
      where: (query, filter) => {
        const cut = Number(filter.value)
        if (!Number.isInteger(cut) || cut < 1) return
        query.where('entries.rank', '<=', cut).where('tournaments.finished', true)
      },
    },
    rank: { column: 'entries.rank', operators: ['eq', 'lte'], sortable: true },
    leaderCardId: { column: 'entries.leader_card_id', operators: ['eq', 'in'] },
    baseCardId: { column: 'entries.base_card_id', operators: ['eq', 'in'] },
    // The archetype, not the printing: common bases are interchangeable, so
    // Capital City must answer with every Vigilance deck. See baseArchetype.
    baseArchetype: {
      column: 'entries.base_name',
      expression: BASE_ARCHETYPE_EXPRESSION,
      operators: ['eq', 'in'],
    },
    leaderLabel: {
      column: 'entries.leader_name',
      expression: LEADER_LABEL_EXPRESSION,
      operators: ['eq', 'in'],
    },
    playerId: { column: 'entries.player_id', operators: ['eq', 'in'] },
    playerName: { column: 'players.name', operators: ['contains'], sortable: true },
    // Every card named has to be in the list, and any printing of it will do.
    withCard: {
      column: 'entries.id',
      operators: ['eq', 'in'],
      where: (query, filter) => {
        for (const card of wantedCards(filter)) query.whereRaw(card.plays, [card.binding])
      },
    },
    withoutCard: {
      column: 'entries.id',
      operators: ['eq', 'in'],
      where: (query, filter) => {
        for (const card of wantedCards(filter)) query.whereRaw(`not ${card.plays}`, [card.binding])
      },
    },
  }

  /**
   * Runs over the list's own query so the two agree on which lists are meant.
   * Byes out, draws as half a win.
   */
  async summary(encoded?: string): Promise<EntriesSummary> {
    const trx = transactionService.getTransaction()
    const query = this.query('list')
    applyListQuery(query, decodeListQuery(encoded), this.modifiers, [])
    // toQuery() on the model builder, not on its knex query: the filters are
    // only applied when the builder is run, and the knex one holds none of them.
    const ids = query.clearOrder().clearSelect().select('entries.id').toQuery()

    const result = await trx.rawQuery(
      `select count(distinct ids.id)::int as entries,
              count(m.id) filter (where m.opponent_entry_id is not null)::int as matches,
              count(m.id) filter (
                where m.opponent_entry_id is not null and m.winner = 'player'
              )::int as wins,
              count(m.id) filter (
                where m.opponent_entry_id is not null and m.winner = 'draw'
              )::int as draws
       from (${ids}) ids
       left join matches m on m.entry_id = ids.id`
    )

    const row = (result.rows[0] ?? {}) as Record<string, unknown>
    const matches = Number(row.matches ?? 0)
    const wins = Number(row.wins ?? 0)
    const draws = Number(row.draws ?? 0)
    return {
      entries: Number(row.entries ?? 0),
      matches,
      wins,
      draws,
      losses: matches - wins - draws,
      winPercentage: matches > 0 ? Number((((wins + draws / 2) / matches) * 100).toFixed(2)) : null,
    }
  }

  protected defaultSort: ListSort[] = [
    { field: 'date', direction: 'desc' },
    { field: 'rank', direction: 'asc' },
  ]

  protected preload(query: ModelQueryBuilderContract<typeof Entry, Entry>, context: QueryContext) {
    super.preload(query, context)
    query.preload('player').preload('tournament')

    if (context === 'list') {
      // Joined, not preloaded: these tables are filtered and sorted on, and a
      // preload runs as a separate query afterwards.
      query
        .select('entries.*')
        .join('tournaments', 'tournaments.id', 'entries.tournament_id')
        .join('players', 'players.id', 'entries.player_id')
        // Left joins: an unresolved leader or base still belongs in the list, and
        // the archetype expressions fall back to the raw name.
        .leftJoin('cards as base_cards', 'base_cards.id', 'entries.base_card_id')
        .leftJoin('cards as leader_cards', 'leader_cards.id', 'entries.leader_card_id')
        // Without a published list an entry is only a standing, already counted
        // as a missing deck on the tournament page.
        .has('cards')
        .preload('leaderCard')
        .preload('baseCard')
        .withCount('cards')
        .select(db.raw(ENTRY_RECORD))
    }

    // Prices only on the detail: the list shows no cost.
    if (context === 'get') {
      query
        .preload('leaderCard', withPrices)
        .preload('baseCard', withPrices)
        .preload('cards', (cards) => cards.preload('card', withPrices))
    } else {
      query.preload('leaderCard', withTranslation).preload('baseCard', withTranslation)
    }
    return query
  }

  /**
   * Read off the entries, not listed from the aspects: which archetypes exist
   * depends on which rare bases have actually been played.
   */
  async baseArchetypes(term: string, limit = 20): Promise<string[]> {
    const trx = transactionService.getTransaction()
    const bindings: (string | number)[] = []

    let where = `entries.base_name <> 'Unknown'`
    if (term !== '') {
      where += ` and (${BASE_ARCHETYPE_EXPRESSION}) ilike ?`
      bindings.push(`%${term.replace(/[%_\\]/g, (char) => `\\${char}`)}%`)
    }
    bindings.push(limit)

    const result = await trx.rawQuery(
      `select distinct (${BASE_ARCHETYPE_EXPRESSION}) as archetype
       from entries
       left join cards base_cards on base_cards.id = entries.base_card_id
       where ${where}
       order by archetype asc
       limit ?`,
      bindings
    )

    return (result.rows as { archetype: string | null }[])
      .map((row) => row.archetype)
      .filter((archetype): archetype is string => Boolean(archetype))
  }

  summarize(entry: Entry): EntrySummary {
    return {
      id: entry.id,
      playerId: entry.playerId,
      playerName: entry.player?.name ?? '',
      rank: entry.rank,
      leader: leaderLabel(entry),
      base: baseLabel(entry),
      aspect: aspectOf(entry),
      cardCount: Number(entry.$extras.cards_count ?? 0),
      record: (entry.$extras.record as MatchRecord | null) ?? null,
      decklistUrl: entry.decklistUrl,
      tournament: eventOf(entry),
    }
  }

  async detail(id: number | string): Promise<EntryDetail> {
    const entry = await this.get(id)
    const run = await this.run(entry)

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
      playerId: entry.playerId,
      playerName: entry.player?.name ?? '',
      rank: entry.rank,
      decklistUrl: entry.decklistUrl,
      deckState: entry.deckState,
      tournament: eventOf(entry),
      leader: leaderLabel(entry),
      base: baseLabel(entry),
      aspect: aspectOf(entry),
      leaderCard: serializeCard(entry.leaderCard ?? null),
      baseCard: serializeCard(entry.baseCard ?? null),
      mainDeck,
      sideboard,
      mainCount: count(mainDeck),
      sideboardCount: count(sideboard),
      // Today's rate: the cost is what it takes to own the list now.
      cost: deckCost(entry, await new CurrencyManager().rate()),
      run,
      record: {
        wins: run.filter((match) => match.result === 'win').length,
        losses: run.filter((match) => match.result === 'loss').length,
        draws: run.filter((match) => match.result === 'draw').length,
      },
    }
  }

  /**
   * Ordered by round id: the import rebuilds rounds in play order, and `rounds`
   * has only a name, which would sort round 10 between 1 and 2.
   */
  private async run(entry: Entry): Promise<EntryRunMatch[]> {
    const matches = await Match.query({ client: transactionService.getTransaction() })
      .where('entryId', entry.id)
      .preload('round')
      .preload('opponentEntry', (opponent) =>
        opponent.preload('player').preload('leaderCard').preload('baseCard')
      )
      .orderBy('roundId', 'asc')

    return matches.map((match) => {
      const opponent = match.opponentEntry

      return {
        round: match.round?.name ?? '',
        result: matchResult(match),
        wins: match.wins,
        losses: match.losses,
        draws: match.draws,
        opponent: opponent
          ? {
              entryId: opponent.id,
              playerId: opponent.playerId,
              playerName: opponent.player?.name ?? '',
              leader: leaderLabel(opponent),
              base: baseLabel(opponent),
              aspect: aspectOf(opponent),
              rank: opponent.rank,
            }
          : null,
      }
    })
  }
}

function eventOf(entry: Entry): EntrySummary['tournament'] {
  return {
    id: entry.tournamentId,
    name: entry.tournament?.type ?? '',
    date: entry.tournament?.date?.toISODate() ?? null,
    format: entry.tournament?.format ?? '',
    set: entry.tournament?.set ?? '',
    country: entry.tournament?.country ?? '',
    players: entry.tournament?.players ?? 0,
    finished: entry.tournament?.finished ?? true,
  }
}

export const withTranslation = (query: ModelQueryBuilderContract<typeof Card, Card>) =>
  localeService.isBase()
    ? query
    : query.preload('translations', (translations) =>
        translations.where('locale', localeService.get())
      )

const withPrices = (query: ModelQueryBuilderContract<typeof Card, Card>) =>
  withTranslation(query).preload('prices', (prices) => prices.where('variant', DEFAULT_VARIANT))

/**
 * Leader and base are added by hand: they live on the entry, not in `deck_cards`,
 * and are often the most expensive cards in the deck.
 */
function deckCost(entry: Entry, rate: number | null): EntryCost | null {
  let main = 0
  let sideboard = 0
  let missing = 0
  let currency: string | null = null
  let source: PriceSource | null = null

  const add = (card: Card | null, quantity: number, zone: 'main' | 'side') => {
    const price = card?.prices?.[0]
    const unit = price ? headlinePrice(price) : null
    if (unit === null) {
      missing += quantity
      return
    }
    currency ??= price!.currency
    source ??= price!.source
    if (zone === 'main') main += unit * quantity
    else sideboard += unit * quantity
  }

  add(entry.leaderCard ?? null, 1, 'main')
  add(entry.baseCard ?? null, 1, 'main')
  for (const slot of entry.cards) {
    add(slot.card ?? null, slot.quantity, slot.zone === 'side' ? 'side' : 'main')
  }

  if (currency === null || source === null) return null

  const round = (value: number) => Number((value * (rate ?? 1)).toFixed(2))
  return {
    currency: rate === null ? currency : DISPLAY_CURRENCY,
    source,
    main: round(main),
    sideboard: round(sideboard),
    total: round(main + sideboard),
    missing,
  }
}

export function leaderLabel(entry: Entry): string {
  const card = entry.leaderCard
  if (!card) return entry.leaderName
  return card.subtitle ? `${card.name}, ${card.subtitle}` : card.name
}

export function baseLabel(entry: Entry): string {
  return entry.baseCard ? baseArchetype(entry.baseCard) : entry.baseName
}

/**
 * TypeScript twin of aspectSql(). The scraped name is only a fallback for an
 * unresolved base: a resolved one with no aspect (Lake Country) genuinely has none.
 */
export function aspectOf(entry: Pick<Entry, 'baseCard' | 'baseName'>): string {
  return entry.baseCard ? (entry.baseCard.aspects[0] ?? '') : entry.baseName.split(' ')[0]
}

/**
 * Falls back per field, not per row: a translation can exist and still lack a
 * subtitle. The type is never translated: the UI groups, filters and finds art by it.
 */
export function serializeCard(card: Card | null): EntryCardEntry['card'] {
  if (!card) return null

  const translation = card.translations?.[0]

  return {
    id: card.id,
    set: card.set,
    number: card.number,
    // Translated with the rest: left in English it disagreed with the fields beside it.
    name: translation?.name ?? card.name,
    subtitle: translation?.subtitle ?? card.subtitle,
    type: card.type,
    aspects: card.aspects,
    // Untranslated, like the type: the decklist page groups units by arena, and
    // "Terrestre" put every unit under Other. The catalog page translates them itself.
    arenas: card.arenas,
    traits: translation?.traits?.length ? translation.traits : card.traits,
    cost: card.cost,
    power: card.power,
    hp: card.hp,
    rarity: translation?.rarity ?? card.rarity,
    frontArt: translation?.frontArt ?? card.frontArt,
    backArt: translation?.backArt ?? card.backArt,
  }
}
