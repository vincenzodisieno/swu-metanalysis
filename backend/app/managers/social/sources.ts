import Card from '#models/card'
import EntryManager, { type EntryCardEntry, type EntryRunMatch } from '#managers/entry_manager'
import MetaManager, { MADE_CUT, type DeckMatchup, type DeckScore } from '#managers/meta_manager'
import { latestOf } from '#managers/tournament_manager'
import { PILLAR_INCLUSION, evaluateCards } from '#managers/deck_suggestion'
import { tournamentScope } from '#managers/sql_scope'
import { FEWEST_COVERED, listedName, ordinal, socialDeck } from '#managers/social/words'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import type { ChoicesSlide, Decklist, ListedCard, ListSlide, SocialDeck } from '#constants/social'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import { previousWeek, weekEnd, type IsoDate } from '#constants/weeks'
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

/** The deck a country brings more than the others do, out of all it brings. */
export type CountryDeck = {
  country: string
  /** Every deck the country brought, whichever it is. */
  decks: number
  deck: SocialDeck
  /** The deck's share there and in all the other countries together, in percent. */
  share: number
  elsewhere: number
}

/** Somebody in a top 8 with a leader hardly anybody plays. */
export type Unlikely = Finisher & {
  /** How many lists have that leader, out of all the lists of the set. */
  lists: number
  ofAll: number
}

/** A match with somebody across the table. */
export type PlayedMatch = EntryRunMatch & { opponent: NonNullable<EntryRunMatch['opponent']> }

/** What the players of one event brought, and how much of it got through the first cut. */
export type Room = {
  cut: number
  /** From the most brought. */
  decks: BroughtDeck[]
}
export type BroughtDeck = { deck: SocialDeck; brought: number; made: number }

/** A card of a list that hardly any other list of the same deck plays. */
export type Tech = { name: string; art: string; quantity: number; playedBy: number }

/** A matchup with games somebody won in it, so that it has a rate. */
export type ToldMatchup = DeckMatchup & { winPercentage: number }

/** A card, and how many of the lists asked about have it. */
export type SharedCard = { name: string; art: string; lists: number }

/** The other lists of the same deck, and the share of them that plays each card. */
type OtherLists = {
  count: number
  /** In the main deck or in the sideboard, in percent. */
  playing: Map<string, number>
  inMainDeck: Map<string, number>
}

/** What the posts are written from. Every figure comes from where the pages take theirs. */
export default class SocialSources {
  readonly meta = new MetaManager()

  /** The set played on that day, up to that day: written again later, it says the same thing. */
  async scopeOn(day: IsoDate, format: string = DEFAULT_FORMAT): Promise<Scope> {
    const set = await setPlayedOn(day)
    const filters: ListFilter[] = [
      { field: 'format', operator: 'eq', value: format },
      { field: 'date', operator: 'lte', value: day },
    ]
    if (set) filters.unshift({ field: 'set', operator: 'eq', value: set })
    return { era: set ? await nameOfSet(set) : 'every set', filters }
  }

  /** From the biggest event down. */
  winnersBetween(from: IsoDate, to: IsoDate, format: string = DEFAULT_FORMAT): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank = 1', [
      { field: 'format', operator: 'eq', value: format },
    ])
  }

  /** Limited and Eternal too: whoever wins an event has won an event. */
  championsBetween(from: IsoDate, to: IsoDate): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank = 1', [])
  }

  /**
   * Who won the big event of that week, when it had one: a few times a year hundreds of
   * people meet in one place. The big ones in Limited never publish a deck, so they are no
   * use here.
   */
  async bigWinnerOf(week: IsoDate): Promise<Finisher | null> {
    const [biggest] = await this.winnersBetween(week, weekEnd(week))
    return biggest && biggest.players >= BIG_ROOM ? biggest : null
  }

  topEightsBetween(from: IsoDate, to: IsoDate): Promise<Finisher[]> {
    return this.finishersBetween(from, to, 'e.rank <= 8', [PREMIER])
  }

  /** Everybody who got through the first cut of that event, the best first. */
  throughTheCut(tournamentId: number): Promise<Finisher[]> {
    return this.readFinishers(`t.id = :tournament and ${MADE_CUT}`, 'e.rank', {
      tournament: tournamentId,
    })
  }

  /** Last weekend's top 8s with a leader hardly anybody plays, once a leader, the rarest first. */
  async unlikelyTopEights(day: IsoDate): Promise<Unlikely[]> {
    const { filters } = await this.scopeOn(day)
    const lists = await this.listsByLeader(filters)
    const ofAll = [...lists.values()].reduce((sum, ofLeader) => sum + ofLeader, 0)
    // In the first days of a set every leader is rare.
    if (ofAll < LISTS_OF_A_FIELD) return []

    const week = previousWeek(day)
    const byLeader = new Map<string, Unlikely>()
    for (const finisher of await this.topEightsBetween(week, weekEnd(week))) {
      const { leader } = finisher.deck
      if (leader === null || byLeader.has(leader)) continue
      if (finisher.players < PLAYERS_WORTH_TELLING) continue

      const ofLeader = lists.get(leader) ?? 0
      if (ofLeader / ofAll > HARDLY_ANYBODY) continue
      byLeader.set(leader, { ...finisher, lists: ofLeader, ofAll })
    }
    return [...byLeader.values()].sort((a, b) => a.lists - b.lists)
  }

  private async listsByLeader(filters: ListFilter[]): Promise<Map<string, number>> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select ${LEADER} as leader, count(*)::int as lists
       ${FROM_ENTRIES}
       where t.finished and ${LEADER} <> 'Unknown'${scope.sql}
       group by 1`,
      scope.bindings
    )
    const rows = result.rows as { leader: string; lists: number }[]
    return new Map(rows.map((row) => [row.leader, row.lists]))
  }

  /** Null where the event had no cut, or never said who made it. */
  async roomOf(tournamentId: number): Promise<Room | null> {
    const result = await transactionService.getTransaction().rawQuery(
      `select ${LEADER} as leader, ${BASE} as base, max(${ASPECT}) as aspect, t.cut_size as cut,
              count(*)::int as brought, (count(*) filter (where ${MADE_CUT}))::int as made
       ${FROM_ENTRIES}
       where t.id = ? and ${LEADER} <> 'Unknown'
       group by 1, 2, t.cut_size
       order by brought desc, leader, base`,
      [tournamentId]
    )
    const rows = result.rows as RoomRow[]
    if (rows.length === 0 || rows[0].cut === null) return null

    const art = await this.leaderArt()
    return {
      cut: rows[0].cut,
      decks: rows.map((row) => ({
        deck: socialDeck(row, art),
        brought: row.brought,
        made: row.made,
      })),
    }
  }

  /** The matches somebody played at their event, byes out, in the order they were played. */
  async matchesOf(finisher: Finisher): Promise<PlayedMatch[]> {
    const run = await new EntryManager().run(finisher.entryId)
    return run.filter((match): match is PlayedMatch => match.opponent !== null)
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
      event: row.type.replace(/ Q$/, ' Qualifier'),
      format: row.format,
      place: placeOf(row.location, row.country),
      date: row.date,
      players: Number(row.players ?? 0),
      record: row.record,
    }))
  }

  async listOf(finisher: Finisher, day: IsoDate): Promise<ListSlide> {
    return {
      kind: 'list',
      player: finisher.player,
      feat: featOf(finisher),
      record: finisher.record,
      ...(await this.decklistOf(finisher, day)),
    }
  }

  async decklistOf(finisher: Finisher, day: IsoDate): Promise<Decklist> {
    const entry = await new EntryManager().detail(finisher.entryId)
    const others = await this.otherListsOf(finisher, day)
    return {
      deck: finisher.deck,
      baseCard: entry.baseCard?.name ?? null,
      main: listed(entry.mainDeck, others),
      side: listed(entry.sideboard, others),
      others: others?.count ?? null,
    }
  }

  /** Null where they are too few to say what is usual, and for a pool nobody chose. */
  private async otherListsOf(finisher: Finisher, day: IsoDate): Promise<OtherLists | null> {
    if (finisher.format === LIMITED) return null

    const { leader, base } = finisher.deck
    const { filters } = await this.scopeOn(day, finisher.format)
    const report = await this.meta.getDeckCards(leader!, base!, filters, null, {
      excludeEntry: finisher.entryId,
    })
    const count = report.baseline.decks
    if (count < LISTS_TO_COMPARE) return null

    return {
      count,
      playing: new Map(report.cards.map((card) => [card.name, (card.decks / count) * 100])),
      inMainDeck: new Map(evaluateCards(report).main.map((card) => [card.name, card.inclusion])),
    }
  }

  /**
   * What sets a list apart from the others of its archetype: the cards almost nobody else
   * plays, and the ones almost everybody does and it left out. Null where it plays what
   * they all play, or where there are too few others to say.
   */
  async choicesOf(finisher: Finisher, day: IsoDate): Promise<ChoicesSlide | null> {
    const others = await this.otherListsOf(finisher, day)
    if (!others) return null

    const { mainDeck, sideboard } = await new EntryManager().detail(finisher.entryId)
    const played = new Map(mainDeck.map((card) => [card.name, card.quantity]))
    const inEither = new Set([...mainDeck, ...sideboard].map((card) => card.name))
    const rare = [...played.keys()]
      .map((name) => ({ name, inclusion: others.playing.get(name) ?? 0, isIn: true }))
      .filter((card) => card.inclusion <= RARE_INCLUSION)
      .sort((a, b) => a.inclusion - b.inclusion)
    const leftOut = [...others.inMainDeck]
      .map(([name, inclusion]) => ({ name, inclusion, isIn: false }))
      .filter((card) => card.inclusion >= PILLAR_INCLUSION && !inEither.has(card.name))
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
      note: `${finisher.player} against ${others.count} other lists of the same deck`,
      choices,
    }
  }

  /** The card of its main deck the fewest others play. One copy may be a whim: it takes two. */
  async techOf(finisher: Finisher, day: IsoDate): Promise<Tech | null> {
    const others = await this.otherListsOf(finisher, day)
    if (!others) return null

    const { mainDeck } = await new EntryManager().detail(finisher.entryId)
    let rarest: Tech | null = null
    for (const { name, quantity, card } of mainDeck) {
      const playedBy = others.playing.get(name) ?? 0
      if (!card || quantity < 2 || playedBy > HARDLY_PLAYED) continue
      if (rarest && playedBy >= rarest.playedBy) continue
      rarest = { name: listedName(name), art: card.frontArt, quantity, playedBy }
    }
    return rarest
  }

  /** The matchups with enough matches to be told, from the one it wins most. */
  async toldMatchups(deck: DeckScore, filters: ListFilter[]): Promise<ToldMatchup[]> {
    const matchups = await this.meta.getDeckMatchups(deck.leader, deck.base, filters)
    return matchups
      .filter((matchup): matchup is ToldMatchup => matchup.winPercentage !== null)
      .filter((matchup) => matchup.matches >= MATCHES_TO_TELL && !isMirror(deck, matchup))
      .sort((a, b) => b.winPercentage - a.winPercentage)
  }

  /** The cards most of those lists have, in the main deck or in the sideboard. */
  async sharedCards(finishers: Finisher[], zone: 'main' | 'side'): Promise<SharedCard[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select c.name, c.front_art as art, count(distinct dc.entry_id)::int as lists,
              sum(dc.quantity)::int as copies
       from deck_cards dc
       join cards c on c.id = dc.card_id
       where dc.zone = ? and dc.entry_id = any(?)
       group by c.id, c.name, c.front_art
       order by lists desc, copies desc, c.name
       limit ?`,
      [zone, finishers.map((finisher) => finisher.entryId), SHARED_CARDS]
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

  /**
   * What each country plays more than the others, from the busiest. Its favourite would be
   * the favourite of nearly everybody. Without a deck that surely stands out it is left out.
   */
  async decksByCountry(filters: ListFilter[]): Promise<CountryDeck[]> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select country, leader, base, aspect, decks,
              (sum(decks) over (partition by country))::int as "ofCountry",
              (sum(decks) over (partition by leader, base))::int as "ofDeck",
              (sum(decks) over ())::int as "ofAll"
       from (
         select t.country, ${LEADER} as leader, ${BASE} as base, max(${ASPECT}) as aspect,
                count(*)::int as decks
         ${FROM_ENTRIES}
         where t.country <> '' and ${LEADER} <> 'Unknown'${scope.sql}
         group by 1, 2, 3
       ) played
       order by "ofCountry" desc, country, leader, base`,
      scope.bindings
    )

    const standouts = new Map<string, CountryRow & { gap: number }>()
    for (const row of result.rows as CountryRow[]) {
      if (row.ofCountry < DECKS_OF_A_COUNTRY || row.decks < DECKS_TO_STAND_OUT) continue
      const gap = surelyMore(row)
      const best = standouts.get(row.country)
      if (gap > (best?.gap ?? 0)) standouts.set(row.country, { ...row, gap })
    }

    const art = await this.leaderArt()
    return [...standouts.values()].map((row) => ({
      country: row.country,
      decks: row.ofCountry,
      deck: socialDeck(row, art),
      share: shareAtHome(row) * 100,
      elsewhere: shareElsewhere(row) * 100,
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

type RoomRow = {
  leader: string
  base: string
  aspect: string | null
  cut: number | null
  brought: number
  made: number
}

type CountryRow = {
  country: string
  leader: string
  base: string
  aspect: string | null
  decks: number
  ofCountry: number
  ofDeck: number
  ofAll: number
}

const shareAtHome = (row: CountryRow) => row.decks / row.ofCountry

const shareElsewhere = (row: CountryRow) =>
  (row.ofDeck - row.decks) / Math.max(row.ofAll - row.ofCountry, 1)

/** How much larger the share is at home, less what two samples this size leave uncertain. */
function surelyMore(row: CountryRow): number {
  const home = shareAtHome(row)
  const away = shareElsewhere(row)
  const uncertain = Math.sqrt(
    (home * (1 - home)) / row.ofCountry +
      (away * (1 - away)) / Math.max(row.ofAll - row.ofCountry, 1)
  )
  return home - away - uncertain
}

export const featOf = ({ rank, event, place }: Finisher) =>
  rank === 1
    ? `won the ${event} in ${place}`
    : `finished ${ordinal(rank)} at the ${event} in ${place}`

export const hasDeck = (finisher: Finisher) => finisher.deck.leader !== null

export const entryKey = (finisher: Finisher) => `entry:${finisher.entryId}`

async function setPlayedOn(day: IsoDate): Promise<string | null> {
  const result = await transactionService
    .getTransaction()
    .rawQuery(`select distinct "set" from tournaments where "set" <> '' and date <= ?`, [day])
  return latestOf((result.rows as { set: string }[]).map((row) => row.set))
}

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

/**
 * "Mulligan TCG, Hamburg, Germany" without the shop, which means nothing abroad. A big event
 * has its organizer there, and at times the town right after it: "FFG Berlin, Germany".
 */
function placeOf(location: string, country: string): string {
  const parts = location.split(',').map((part) => part.trim())
  if (parts.length > 2) return parts.slice(1).join(', ').replace(' - ', ', ')

  const town = parts[0].replace(ORGANIZERS, '')
  if (town !== '' && town !== parts[0]) return [town, ...parts.slice(1)].join(', ')
  return WITH_ARTICLE.includes(country) ? `the ${country}` : country
}

/** Two cards of the same name are told apart by their second one, as "Sabine Wren" often is. */
function listed(cards: EntryCardEntry[], others: OtherLists | null): ListedCard[] {
  const names = cards.map(({ name, card }) => card?.name ?? name)
  return cards.map(({ name: written, quantity, card }, index) => {
    const playedBy = others && (others.playing.get(written) ?? 0)
    const isShared = names.filter((name) => name === names[index]).length > 1
    return {
      name: isShared && card?.subtitle ? `${names[index]}, ${card.subtitle}` : names[index],
      quantity,
      art: card?.frontArt ?? null,
      card: card && { type: card.type, arenas: card.arenas, cost: card.cost },
      playedBy: playedBy !== null && playedBy <= HARDLY_PLAYED ? playedBy : null,
    }
  })
}

const copiesOf = (quantity: number) => (quantity === 1 ? '1 copy here' : `${quantity} copies here`)

const isMirror = (deck: DeckScore, matchup: DeckMatchup) =>
  deck.leader === matchup.leader && deck.base === matchup.base

/** The archetype of an entry, for the queries written over `FROM_ENTRIES`. */
export const LEADER = leaderLabelSql('lc', 'e.leader_name')
export const BASE = baseArchetypeSql('bc', 'e.base_name')
export const ASPECT = aspectSql('bc', 'e.base_name')

/** The colour a leader is played in the most: some bases have none. */
export const USUAL_ASPECT = `mode() within group (order by ${ASPECT}) filter (where ${ASPECT} <> '')`

export const FROM_ENTRIES = `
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

const ORGANIZERS = /^(?:(?:FFG|OPE|Fanfinity|Star City Games|Organized Play Events)[\s-]*)+/

/** On its own, "in USA" is not English. */
const WITH_ARTICLE = ['USA', 'UK', 'Netherlands', 'Philippines', 'Czech Republic']

const LIMITED = 'Limited'

/** Three rooms' worth of a top 8: at a smaller event nearly half of who comes is in it. */
export const PLAYERS_WORTH_TELLING = 24

const PREMIER: ListFilter = { field: 'format', operator: 'eq', value: DEFAULT_FORMAT }

/** Under this many matches a matchup is an anecdote, and a picture travels without its context. */
const MATCHES_TO_TELL = 20
/** How many lists of an archetype it takes before one of them can be called different. */
const LISTS_TO_COMPARE = 15
/** At most three lists in ten play it: a choice, and not a habit. */
const RARE_INCLUSION = 30
/** At most one list in ten: what a list marks as nobody else's idea. */
const HARDLY_PLAYED = 10
/** At most one list in a hundred has that leader. */
const HARDLY_ANYBODY = 0.01
const LISTS_OF_A_FIELD = 500
const BIG_ROOM = 200
/** A page of whole cards. */
export const SHARED_CARDS = 6
const RARE_TOLD = 4
const LEFT_OUT_TOLD = 2
/** Two shops' worth: with fewer, a country plays what one group of friends plays. */
const DECKS_OF_A_COUNTRY = 60
/** And with fewer of one deck, it is one group of friends that plays it. */
const DECKS_TO_STAND_OUT = 5
