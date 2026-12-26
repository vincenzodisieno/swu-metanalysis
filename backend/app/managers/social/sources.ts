import Card from '#models/card'
import EntryManager, { type EntryCardEntry } from '#managers/entry_manager'
import MetaManager, { type DeckMatchup, type DeckScore } from '#managers/meta_manager'
import TournamentManager from '#managers/tournament_manager'
import { PILLAR_INCLUSION, evaluateCards } from '#managers/deck_suggestion'
import { tournamentScope } from '#managers/sql_scope'
import { FEWEST_COVERED, listedName, ordinal, socialDeck } from '#managers/social/words'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import type { ChoicesSlide, Decklist, ListedCard, ListSlide, SocialDeck } from '#constants/social'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import type { IsoDate } from '#constants/weeks'
import type { ListFilter } from '#constants/list_query'

/** Somebody who finished an event high enough to be told. */
export type Finisher = {
  entryId: number
  tournamentId: number
  rank: number
  player: string
  deck: SocialDeck
  hasList: boolean
  event: string
  format: string
  place: string
  date: IsoDate
  players: number
  /** "6-0-1", byes out; null where the event published no pairings. */
  record: string | null
}

export type Scope = { era: string; filters: ListFilter[] }

/** Which deck a country brings the most, out of all it brings. */
export type CountryDeck = { country: string; decks: number; deck: SocialDeck; share: number }

/** What the posts are written from. Every figure comes from where the pages take theirs. */
export default class SocialSources {
  readonly meta = new MetaManager()

  /** The current set in Premier, up to that day: written again later, it says the same thing. */
  async scopeOn(day: IsoDate): Promise<Scope> {
    const { latestSet } = await new TournamentManager().facets()
    const filters: ListFilter[] = [
      { field: 'format', operator: 'eq', value: DEFAULT_FORMAT },
      { field: 'date', operator: 'lte', value: day },
    ]
    if (latestSet) filters.unshift({ field: 'set', operator: 'eq', value: latestSet })
    return { era: latestSet ? await nameOfSet(latestSet) : 'every set', filters }
  }

  /** From the biggest event down. */
  winnersBetween(from: IsoDate, to: IsoDate): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank = 1', [PREMIER])
  }

  /** Limited and Eternal too: whoever wins an event has won an event. */
  championsBetween(from: IsoDate, to: IsoDate): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank = 1', [])
  }

  topEightsBetween(from: IsoDate, to: IsoDate): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank <= 8', [PREMIER])
  }

  /** The best finish of the archetype: the biggest event it won, or came closest to. */
  async bestListOf(deck: DeckScore, filters: ListFilter[]): Promise<Finisher | null> {
    const scope = tournamentScope(filters)
    const finishes = await this.readFinishers(
      `e.rank <= 8 and e.deck_state = 'complete' and ${LEADER} = :leader and ${BASE} = :base${scope.sql}`,
      'e.rank, t.players desc',
      { leader: deck.leader, base: deck.base, ...scope.bindings }
    )
    return finishes[0] ?? null
  }

  private finishersBetween(
    from: IsoDate,
    to: IsoDate,
    rank: string,
    filters: ListFilter[]
  ): Promise<Finisher[]> {
    const scope = tournamentScope([
      ...filters,
      { field: 'date', operator: 'between', value: [from, to] },
    ])
    return this.readFinishers(
      `${rank}${scope.sql}`,
      't.players desc, t.date, t.id, e.rank',
      scope.bindings
    )
  }

  private async readFinishers(
    where: string,
    order: string,
    bindings: Record<string, string | number | boolean>
  ): Promise<Finisher[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select e.id as "entryId", t.id as "tournamentId", e.rank,
              e.deck_state = 'complete' as "hasList",
              t.location, t.type, t.format, t.country, t.date::text as date, t.players,
              ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect, p.name as player,
              ${RECORD} as record
       ${FROM_ENTRIES}
       where t.finished and ${where}
       order by ${order}`,
      bindings
    )

    const art = await this.leaderArt()
    return (result.rows as FinisherRow[]).map((row) => ({
      entryId: Number(row.entryId),
      tournamentId: Number(row.tournamentId),
      rank: Number(row.rank),
      player: row.player,
      deck: socialDeck(row, art),
      hasList: row.hasList,
      event: row.type,
      format: row.format,
      place: placeOf(row.location, row.country),
      date: row.date,
      players: Number(row.players ?? 0),
      record: row.record,
    }))
  }

  async listOf(finisher: Finisher): Promise<ListSlide> {
    return {
      kind: 'list',
      player: finisher.player,
      feat: featOf(finisher),
      record: finisher.record,
      ...(await this.decklistOf(finisher)),
    }
  }

  async decklistOf(finisher: Finisher): Promise<Decklist> {
    const entry = await new EntryManager().detail(finisher.entryId)
    return {
      deck: finisher.deck,
      baseCard: entry.baseCard?.name ?? null,
      main: listed(entry.mainDeck),
      side: listed(entry.sideboard),
    }
  }

  /**
   * What sets a list apart from the others of its archetype: the cards almost nobody else
   * plays, and the ones almost everybody does and it left out. Null where it plays what
   * they all play, or where there are too few others to say.
   */
  async choicesOf(finisher: Finisher, filters: ListFilter[]): Promise<ChoicesSlide | null> {
    const { leader, base } = finisher.deck
    const report = await this.meta.getDeckCards(leader!, base!, filters, null, {
      excludeEntry: finisher.entryId,
    })
    if (report.baseline.decks < LISTS_TO_COMPARE) return null

    const { mainDeck } = await new EntryManager().detail(finisher.entryId)
    const played = new Map(mainDeck.map((card) => [card.name, card.quantity]))
    const known = new Map(evaluateCards(report).main.map((card) => [card.name, card.inclusion]))
    const rare = [...played.keys()]
      .map((name) => ({ name, inclusion: known.get(name) ?? 0, isIn: true }))
      .filter((card) => card.inclusion <= RARE_INCLUSION)
      .sort((a, b) => a.inclusion - b.inclusion)
    const leftOut = [...known]
      .map(([name, inclusion]) => ({ name, inclusion, isIn: false }))
      .filter((card) => card.inclusion >= PILLAR_INCLUSION && !played.has(card.name))
      .sort((a, b) => b.inclusion - a.inclusion)

    const told = [...rare.slice(0, RARE_TOLD), ...leftOut.slice(0, LEFT_OUT_TOLD)]
    const art = await this.artByListedName(told.map((card) => card.name))
    const choices = told
      .filter((card) => art.has(card.name))
      .map(({ name, inclusion, isIn }) => ({
        name: listedName(name),
        art: art.get(name)!,
        detail: isIn ? copiesOf(played.get(name)!) : 'Not in this list',
        figure: { value: `${Math.round(inclusion)}%`, label: 'of the others play it' },
        isIn,
      }))
    if (choices.length < FEWEST_COVERED) return null

    return {
      kind: 'choices',
      title: 'What makes it different',
      note: `${finisher.player} against ${report.baseline.decks} other lists of the same deck`,
      choices,
    }
  }

  /** The matchups with enough matches to be told, from the one it wins most. */
  async toldMatchups(deck: DeckScore, filters: ListFilter[]): Promise<DeckMatchup[]> {
    const matchups = await this.meta.getDeckMatchups(deck.leader, deck.base, filters)
    return matchups
      .filter((matchup) => matchup.matches >= MATCHES_TO_TELL && !isMirror(deck, matchup))
      .sort((a, b) => b.winPercentage - a.winPercentage)
  }

  /** What a set of lists has in common, in the main deck or in the sideboard. */
  async sharedCards(
    entries: number[],
    zone: 'main' | 'side',
    limit: number
  ): Promise<{ name: string; art: string; lists: number }[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select c.name, c.front_art as art, count(distinct dc.entry_id)::int as lists,
              sum(dc.quantity)::int as copies
       from deck_cards dc
       join cards c on c.id = dc.card_id
       where dc.zone = ? and dc.entry_id = any(?)
       group by c.id, c.name, c.front_art
       order by lists desc, copies desc, c.name
       limit ?`,
      [zone, entries, limit]
    )
    return result.rows
  }

  /** The picture of each card by the name lists write it with. */
  async artByListedName(names: string[]): Promise<Map<string, string>> {
    const result = await transactionService.getTransaction().rawQuery(
      `select distinct on (dc.name) dc.name, c.front_art as art
       from deck_cards dc
       join cards c on c.id = dc.card_id
       where dc.name = any(?)
       order by dc.name, c.id`,
      [names]
    )
    const rows = result.rows as { name: string; art: string }[]
    return new Map(rows.map((row) => [row.name, row.art]))
  }

  async artOfCard(id: number): Promise<string | null> {
    const card = await Card.find(id, { client: transactionService.getTransaction() })
    return card?.frontArt ?? null
  }

  /** The countries with enough decks to have a taste of their own, from the busiest. */
  async decksByCountry(filters: ListFilter[]): Promise<CountryDeck[]> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select distinct on (total, country) country, leader, base, aspect, decks, total
       from (
         select t.country, ${LEADER} as leader, ${BASE} as base, max(${ASPECT}) as aspect,
                count(*)::int as decks,
                (sum(count(*)) over (partition by t.country))::int as total
         ${FROM_ENTRIES}
         where t.country <> '' and ${LEADER} <> 'Unknown'${scope.sql}
         group by 1, 2, 3
       ) played
       where total >= ${DECKS_OF_A_COUNTRY}
       order by total desc, country, decks desc, leader`,
      scope.bindings
    )
    const art = await this.leaderArt()
    return (result.rows as CountryRow[]).map((row) => ({
      country: row.country,
      decks: row.total,
      deck: socialDeck(row, art),
      share: (row.decks / row.total) * 100,
    }))
  }

  /**
   * The picture of each leader with the most illustration and the least card on it: the
   * Showcase, seen from the side it is deployed on.
   */
  leaderArt(): Promise<Map<string, string>> {
    this.artByLeader ??= readLeaderArt()
    return this.artByLeader
  }

  private artByLeader: Promise<Map<string, string>> | null = null
}

type FinisherRow = Omit<Finisher, 'deck' | 'place'> & {
  location: string
  type: string
  country: string
  leader: string
  base: string
  aspect: string | null
}

type CountryRow = {
  country: string
  leader: string
  base: string
  aspect: string | null
  decks: number
  total: number
}

export const featOf = ({ rank, event, place }: Finisher) =>
  rank === 1
    ? `won the ${event} in ${place}`
    : `finished ${ordinal(rank)} at the ${event} in ${place}`

export const hasDeck = (finisher: Finisher) => finisher.deck.leader !== null

export const entryKey = (finisher: Finisher) => `entry:${finisher.entryId}`

async function nameOfSet(code: string): Promise<string> {
  const card = await Card.query()
    .select('setName')
    .where('set', code)
    .whereNotNull('setName')
    .useTransaction(transactionService.getTransaction())
    .first()
  return card?.setName ?? code
}

async function readLeaderArt(): Promise<Map<string, string>> {
  const result = await transactionService.getTransaction().rawQuery(
    `select distinct on (label) label, art from (
       select ${leaderLabelSql('c', 'c.name')} as label,
              coalesce(v.back_art, v.front_art) as art, v.variant_type, v.id
       from cards c
       join card_variants v on v.card_id = c.id
       where c.type = 'Leader'
     ) printings
     order by label, (variant_type = 'Showcase') desc, (variant_type = 'Hyperspace') desc,
              (variant_type = 'Standard') desc, id`
  )
  return new Map(
    (result.rows as { label: string; art: string }[]).map((row) => [row.label, row.art])
  )
}

/** "Mulligan TCG, Hamburg, Germany" without the shop, which means nothing abroad. */
function placeOf(location: string, country: string): string {
  const parts = location.split(',').map((part) => part.trim())
  if (parts.length > 2) return parts.slice(1).join(', ').replace(' - ', ', ')
  return WITH_ARTICLE.includes(country) ? `the ${country}` : country
}

/** Two cards of the same name are told apart by their second one, as "Sabine Wren" often is. */
function listed(cards: EntryCardEntry[]): ListedCard[] {
  const names = cards.map(({ name, card }) => card?.name ?? name)
  return cards.map(({ quantity, card }, index) => {
    const isShared = names.filter((name) => name === names[index]).length > 1
    return {
      name: isShared && card?.subtitle ? `${names[index]}, ${card.subtitle}` : names[index],
      quantity,
      art: card?.frontArt ?? null,
      card: card && { type: card.type, arenas: card.arenas, cost: card.cost },
    }
  })
}

const copiesOf = (quantity: number) => (quantity === 1 ? '1 copy here' : `${quantity} copies here`)

const isMirror = (deck: DeckScore, matchup: DeckMatchup) =>
  deck.leader === matchup.leader && deck.base === matchup.base

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')

const FROM_ENTRIES = `
  from entries e
  join tournaments t on t.id = e.tournament_id
  join players p on p.id = e.player_id
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

const RECORD = `(
  select case when count(*) = 0 then null else
           count(*) filter (where m.winner = 'player') || '-' ||
           count(*) filter (where m.winner = 'opponent') ||
           case when count(*) filter (where m.winner = 'draw') > 0
             then '-' || count(*) filter (where m.winner = 'draw') else '' end
         end
  from matches m
  where m.entry_id = e.id and m.opponent_entry_id is not null
)`

/** On its own, "in USA" is not English. */
const WITH_ARTICLE = ['USA', 'UK', 'Netherlands', 'Philippines', 'Czech Republic']

const PREMIER: ListFilter = { field: 'format', operator: 'eq', value: DEFAULT_FORMAT }

/** Under this many matches a matchup is an anecdote, and a picture travels without its context. */
const MATCHES_TO_TELL = 20
/** How many lists of an archetype it takes before one of them can be called different. */
const LISTS_TO_COMPARE = 15
/** At most three lists in ten play it: a choice, and not a habit. */
const RARE_INCLUSION = 30
const RARE_TOLD = 4
const LEFT_OUT_TOLD = 2
/** Two shops' worth: with fewer, a country plays what one group of friends plays. */
const DECKS_OF_A_COUNTRY = 60
