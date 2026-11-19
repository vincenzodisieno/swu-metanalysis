import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { levelRankSql, thresholdSql } from '#constants/event_levels'
import Entry from '#models/entry'
import Match from '#models/match'
import type Card from '#models/card'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import {
  PLACEMENT_FIELD,
  decodeListQuery,
  type ListFilter,
  type ListSort,
} from '#constants/list_query'
import { applyListQuery } from '#managers/modifiers'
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
    /* The catalog row, so a slot in a list is a link to the card's own page. */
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
 * What the list costs to own, at the cheapest finish.
 *
 * `missing` is the count of slots no price could be put on, and it is the
 * figure that decides whether the total is worth reading: a sixty-card deck
 * with twelve unpriced slots has a total that is wrong by an unknown amount,
 * and quoting it without saying so would be worse than quoting nothing.
 */
export type EntryCost = {
  currency: string
  source: PriceSource
  main: number
  sideboard: number
  total: number
  missing: number
}

/** One published decklist, as a search result rather than as a deck. */
export type EntrySummary = {
  id: number
  playerId: number
  playerName: string
  rank: number | null
  leader: string
  base: string
  aspect: string
  cardCount: number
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
    /** Until it is, the entry's rank is its place after the last closed round. */
    finished: boolean
  }
}

/**
 * One round of this deck's tournament, from this deck's side of the table.
 *
 * Read off the perspective row rather than the canonical one: every match is
 * stored twice, once per player, and the copy whose `entryId` is this entry
 * already carries the score and the verdict the right way round. Taking the
 * `original` row instead would mean flipping half of them by hand.
 */
export type EntryRunMatch = {
  round: string
  result: MatchResult
  wins: number
  losses: number
  draws: number
  /** Null on a bye: nobody was across the table, so there is nobody to name. */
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
  /**
   * What the published list turned out to be, so the reader is told here
   * rather than having to open melee and work it out.
   */
  deckState: DeckState
  /** The event the list was brought to, so the page can name it and link to it. */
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
  /** Round by round, in the order they were played. Empty for an event whose
   *  pairings were never published - a standings-only import has no matches. */
  run: EntryRunMatch[]
  record: MatchRecord
}

/** The archetype rule over the base joined in preload(); see baseArchetypeSql. */
const BASE_ARCHETYPE_EXPRESSION = baseArchetypeSql('base_cards', 'entries.base_name')

/**
 * The leader written the way the meta table writes it, name and subtitle
 * together.
 *
 * Not `leaderCardId`: two printings of one leader are two rows in `cards` and
 * one archetype to a reader, and the standings group by this label. A page that
 * lists "the decks of this archetype" has to ask the same question the ranking
 * answered, or it lists a subset of them.
 */
const LEADER_LABEL_EXPRESSION = leaderLabelSql('leader_cards', 'entries.leader_name')

export type EntriesSummary = {
  entries: number
  matches: number
  wins: number
  losses: number
  draws: number
  /** Raw: these are the lists themselves, not an estimate of a deck. */
  winPercentage: number | null
}

const PLAYS_CARD = `exists (
  select 1 from deck_cards dc
  join cards c on c.id = dc.card_id
  where dc.entry_id = entries.id and dc.zone = 'main'
    and c.name_key = (select name_key from cards where id = ?)
)`

function cardIdOf(filter: ListFilter): number | null {
  const id = Number(Array.isArray(filter.value) ? filter.value[0] : filter.value)
  return Number.isInteger(id) && id > 0 ? id : null
}

export default class EntryManager extends ReadManager<typeof Entry> {
  protected model = Entry
  protected filters = [
    equals<typeof Entry>('tournamentId'),
    equals<typeof Entry>('playerId'),
    equals<typeof Entry>('leaderCardId'),
    equals<typeof Entry>('baseCardId'),
  ]

  /**
   * The tournament's own columns are filterable from here.
   *
   * A decklist is only ever looked for inside a scope - this set, this format,
   * the top 8 - and those live on `tournaments`, not on the entry. The join
   * below is what makes them reachable; without it the page would need a
   * second request just to know which entries to ask for.
   */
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
    // The cut is cumulative - 16 contains 8 - so it is only ever a ceiling. Made
    // at an event that is over: the table of one still running is a round.
    [PLACEMENT_FIELD]: {
      column: 'entries.rank',
      operators: ['lte'],
      where: (query, filter) => {
        const cut = Number(filter.value)
        if (!Number.isInteger(cut) || cut < 1) return
        query.where('entries.rank', '<=', cut).where('tournaments.finished', true)
      },
    },
    rank: { column: 'entries.rank', operators: ['eq', 'lte'], sortable: true },
    leaderCardId: { column: 'entries.leader_card_id', operators: ['eq', 'in'] },
    baseCardId: { column: 'entries.base_card_id', operators: ['eq', 'in'] },
    /*
     * What a reader means by "the base" is the archetype, not the printing.
     *
     * Every set prints two common bases per aspect that do nothing but hold hit
     * points, so asking for Capital City answers with the decks that happened to
     * register that card rather than the Vigilance decks - which is the question
     * being asked, and the one the meta table is built on. See baseArchetype.
     */
    baseArchetype: {
      column: 'entries.base_name',
      expression: BASE_ARCHETYPE_EXPRESSION,
      operators: ['eq', 'in'],
    },
    /** The other half of an archetype's identity; see LEADER_LABEL_EXPRESSION. */
    leaderLabel: {
      column: 'entries.leader_name',
      expression: LEADER_LABEL_EXPRESSION,
      operators: ['eq', 'in'],
    },
    playerId: { column: 'entries.player_id', operators: ['eq', 'in'] },
    playerName: { column: 'players.name', operators: ['contains'], sortable: true },
    /*
     * A card in the main deck, by catalog id but matched on its name: the same
     * card printed in two sets is two rows in `cards`, and a list that registered
     * the other printing still plays it.
     */
    withCard: {
      column: 'entries.id',
      operators: ['eq'],
      where: (query, filter) => {
        const id = cardIdOf(filter)
        if (id !== null) query.whereRaw(PLAYS_CARD, [id])
      },
    },
    withoutCard: {
      column: 'entries.id',
      operators: ['eq'],
      where: (query, filter) => {
        const id = cardIdOf(filter)
        if (id !== null) query.whereRaw(`not ${PLAYS_CARD}`, [id])
      },
    },
  }

  /**
   * The record of every list the filters leave, in one line above the table.
   *
   * Over the same query the list runs, so the two cannot disagree about which
   * lists are meant: "the lists with this card" is the table, and this is how
   * they did. Byes out, draws as half a win, as everywhere else.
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

  /** Newest event first, best finish first inside it: how results are read. */
  protected defaultSort: ListSort[] = [
    { field: 'date', direction: 'desc' },
    { field: 'rank', direction: 'asc' },
  ]

  protected preload(query: ModelQueryBuilderContract<typeof Entry, Entry>, context: QueryContext) {
    super.preload(query, context)
    // Both on every context: the detail page names the player and the event and
    // links to each, the same way a row of the list does.
    query.preload('player').preload('tournament')

    if (context === 'list') {
      // Joined rather than preloaded: these tables are filtered and ordered on,
      // which a preload cannot do - it runs as a second query afterwards.
      query
        .select('entries.*')
        .join('tournaments', 'tournaments.id', 'entries.tournament_id')
        .join('players', 'players.id', 'entries.player_id')
        // Left, and only for the archetype filter to read: an entry whose base
        // matched no printing still belongs in the list, and the expression
        // falls back to its raw name.
        .leftJoin('cards as base_cards', 'base_cards.id', 'entries.base_card_id')
        // The same, for the leader half of the archetype filter.
        .leftJoin('cards as leader_cards', 'leader_cards.id', 'entries.leader_card_id')
        // An entry whose player never published a list is a standing, not a
        // decklist. It belongs in the tournament's table and its absence is
        // already counted there as a missing deck; here it would be a row that
        // cannot be opened.
        .has('cards')
        .preload('leaderCard')
        .preload('baseCard')
        .withCount('cards')
    }

    // Prices only on the detail: the list draws no cost, and preloading them
    // there would be a join per row for a column nobody reads.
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
   * The archetypes a reader can actually ask for, as the picker types.
   *
   * Read off the entries rather than listed from the aspects: which archetypes
   * exist depends on which rare bases have been played, and a fixed list would
   * offer archetypes no deck has ever registered while missing every base
   * printed after it was written.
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

  /**
   * The list rows, flattened.
   *
   * A search result is read as one line - who, where, how they placed - so the
   * nested tournament and player the models carry are collapsed here rather
   * than in the client, which would otherwise reimplement the same reshaping on
   * every page that lists entries.
   */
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
      decklistUrl: entry.decklistUrl,
      tournament: eventOf(entry),
    }
  }

  /**
   * One entry with its decklist resolved against the catalog, so the client can
   * group and order it without a second request or a join of its own.
   */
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
      // Converted at today's rate: a deck cost is what it would take to own the
      // list now, so the rate that matters is now's.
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
   * Ordered by round id, which is the order the rounds were played.
   *
   * `rounds` carries a name and nothing to sort on, and the import deletes and
   * rebuilds a tournament's rounds in the order it read them - so the ids are
   * the running order, and sorting by the name would put round 10 between 1
   * and 2.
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

/** The event, the same shape on the list and on the detail: both name it and link to it. */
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

/**
 * The one language the reader asked for, or nothing at all when that language
 * is the catalog's own - see serializeCard, which falls back per field.
 */
export const withTranslation = (query: ModelQueryBuilderContract<typeof Card, Card>) =>
  localeService.isBase()
    ? query
    : query.preload('translations', (translations) =>
        translations.where('locale', localeService.get())
      )

const withPrices = (query: ModelQueryBuilderContract<typeof Card, Card>) =>
  withTranslation(query).preload('prices', (prices) => prices.where('variant', DEFAULT_VARIANT))

/**
 * The list's price at the cheapest finish, leader and base included.
 *
 * Neither of those lives in `deck_cards` - an entry carries them in its own
 * columns - so a total built from the slots alone would leave out the two most
 * expensive cards in most decks.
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

/** The catalog's spelling when the card resolved, the scraped one otherwise. */
export function leaderLabel(entry: Entry): string {
  const card = entry.leaderCard
  if (!card) return entry.leaderName
  return card.subtitle ? `${card.name}, ${card.subtitle}` : card.name
}

export function baseLabel(entry: Entry): string {
  return entry.baseCard ? baseArchetype(entry.baseCard) : entry.baseName
}

/**
 * The aspect an archetype is coloured by - the TypeScript twin of aspectSql().
 *
 * Written once because it was written four times, and a rule spelled four times
 * is a rule that will be corrected in three of them. The first word of the
 * scraped name is only guessed at when the base matched no printing: a base
 * that resolved and still has no aspect (Lake Country) genuinely has none, and
 * reading its name would colour it by the word "Lake".
 */
export function aspectOf(entry: Pick<Entry, 'baseCard' | 'baseName'>): string {
  return entry.baseCard ? (entry.baseCard.aspects[0] ?? '') : entry.baseName.split(' ')[0]
}

/**
 * The card as the reader asked to see it, field by field.
 *
 * Field by field and not row by row: a language is given cards one set at a
 * time and a set one card at a time, so a translation that exists may still be
 * missing a subtitle. Falling back per field leaves an Italian card with an
 * English subtitle, which is the truth; falling back per row would throw away
 * the translated art and traits along with it.
 *
 * The name and the type are never translated. The name is the same in every
 * language - it is a proper noun - and the type is what the interface groups,
 * filters and looks art up by, so translating it would break every lookup that
 * asks for `Leader`.
 */
export function serializeCard(card: Card | null): EntryCardEntry['card'] {
  if (!card) return null

  const translation = card.translations?.[0]

  return {
    id: card.id,
    set: card.set,
    number: card.number,
    /*
     * The name was the one field left in English while every other one beside
     * it was translated, so a French list drew a French label from its own text
     * and an Italian reader got the English name of the same card two rows
     * down. The catalog's spelling stays the fallback: not every card has a
     * translation in every language.
     */
    name: translation?.name ?? card.name,
    subtitle: translation?.subtitle ?? card.subtitle,
    type: card.type,
    aspects: card.aspects,
    /*
     * The catalog's own, never the translation's: this is what the decklist
     * page groups units by - ground from space - and an Italian reader was
     * handed "Terrestre", which matches neither, so every unit in every list
     * fell into "Other". Same reason the type is not translated. Where arenas
     * are shown to somebody rather than grouped by, the catalog page reads them
     * through its own query, which does translate them.
     */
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
