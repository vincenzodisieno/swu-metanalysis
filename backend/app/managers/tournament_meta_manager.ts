import { ASPECT, BASE, COUNTABLE_DECK, KNOWN, LEADER, archetypeKey } from '#managers/meta_manager'
import { beyondChance } from '#constants/chance'
import { recordSql, type MatchRecord } from '#constants/matches'
import { KEPT_EACH_WEEK } from '#constants/meta'
import { winPercentageOf } from '#constants/rates'
import transactionService from '#services/transaction_service'

/** What an event is read against: the lists people were bringing in those weeks. */
export type FieldOfTheMoment = {
  set: string
  /** The Sunday of the event's week, the last day that counts. */
  until: string
  events: number
  lists: number
}

/** How often something was brought here, and in the field. Shares in percent. */
type Gap = {
  share: number
  /** Null where there is no field to read it against. */
  fieldShare: number | null
  delta: number | null
}

export type DeckGap = Gap & {
  leader: string
  base: string
  aspect: string
  entries: number
}

export type TournamentDeck = DeckGap &
  MatchRecord & {
    /** Over games, and as they went: five rounds leave nothing to shrink toward. */
    winPercentage: number | null
    best: number | null
  }

export type TournamentDecksReport = {
  entries: number
  /** Null for the first event of a set, or one of a format nobody else played. */
  field: FieldOfTheMoment | null
  decks: TournamentDeck[]
  /** Brought more than in the field, by more than chance, the widest gap first. */
  more: DeckGap[]
  /** Brought less, or not at all. */
  less: DeckGap[]
}

export type TournamentCard = Gap & {
  cardId: number | null
  name: string
  /** Decklists of this event with it in the main deck. */
  decks: number
  averageCopies: number
}

export type TournamentCardsReport = {
  /** Countable decklists in the event. */
  decks: number
  field: FieldOfTheMoment | null
  mostPlayed: TournamentCard[]
  /** Played more than in the field, by more than chance, the widest gap first. */
  standOut: TournamentCard[]
}

/** The lists of the field, and how much they are worth as if each weighed the same. */
type Weighed = { total: number; effective: number }

/**
 * One event against the field of its own moment: the other events of the same set and format
 * up to the end of its week, the last weeks counting most, as relevance does.
 *
 * Not the filters the site is on, and not the whole set: read against decks that came out
 * after it, an event of October would look odd for not having brought them. And without the
 * event itself, or a large one would be compared with a field it largely is.
 */
export default class TournamentMetaManager {
  async decks(tournamentId: number): Promise<TournamentDecksReport> {
    const field = await this.fieldOf(tournamentId)
    const brought = await this.broughtTo(tournamentId)
    const played = field ? await this.decksOfField(tournamentId) : []

    const entries = brought.reduce((sum, deck) => sum + deck.entries, 0)
    const weighed = weightOf(played)
    const inField = new Map(played.map((deck) => [archetypeKey(deck.leader, deck.base), deck]))
    const inRoom = new Set(brought.map((deck) => archetypeKey(deck.leader, deck.base)))

    const decks = brought.map((deck): TournamentDeck => {
      const known = inField.get(archetypeKey(deck.leader, deck.base))
      const { won, lost, ...rest } = deck
      return {
        ...rest,
        ...gapOf(deck.entries, entries, field && (known?.weight ?? 0), weighed),
        winPercentage: winPercentageOf(won, lost),
      }
    })
    const absent = played
      .filter((deck) => !inRoom.has(archetypeKey(deck.leader, deck.base)))
      .map(({ leader, base, aspect, weight }): DeckGap => ({
        leader,
        base,
        aspect,
        entries: 0,
        ...gapOf(0, entries, weight, weighed),
      }))

    const sideOf = (deck: DeckGap) => sideOfChance(deck.entries, entries, deck, weighed)
    const gaps = field ? [...decks.map(onlyTheGap), ...absent] : []
    return {
      entries,
      field,
      decks,
      more: widestFirst(gaps.filter((deck) => sideOf(deck) === 'more')).slice(0, GAPS_SHOWN),
      less: widestFirst(gaps.filter((deck) => sideOf(deck) === 'less')).slice(0, GAPS_SHOWN),
    }
  }

  /** Decks, not copies: three of a card are one list that plays it. */
  async cards(tournamentId: number): Promise<TournamentCardsReport> {
    const field = await this.fieldOf(tournamentId, COUNTABLE_DECK)
    const { decks, played } = await this.cardsOf(tournamentId)
    const { weighed, weights } = field
      ? await this.cardsOfField(tournamentId)
      : { weighed: NOTHING, weights: new Map<number | null, number>() }

    const cards = played.map((card): TournamentCard => ({
      ...card,
      ...gapOf(card.decks, decks, field && (weights.get(card.cardId) ?? 0), weighed),
    }))
    const standOut = field
      ? cards.filter((card) => sideOfChance(card.decks, decks, card, weighed) === 'more')
      : []
    return {
      decks,
      field,
      mostPlayed: [...cards]
        .sort((a, b) => b.decks - a.decks || a.name.localeCompare(b.name))
        .slice(0, CARDS_SHOWN),
      standOut: widestFirst(standOut).slice(0, CARDS_SHOWN),
    }
  }

  private async fieldOf(id: number, lists = KNOWN): Promise<FieldOfTheMoment | null> {
    const [field] = await this.rows<FieldOfTheMoment>(
      `with ${EVENT}
       select min(event."set") as set,
              (min(event.week) + 6)::text as until,
              count(distinct t.id)::int as events,
              count(*)::int as lists
       ${FROM_FIELD}
       where ${lists}`,
      id
    )
    return field.lists > 0 ? field : null
  }

  /** Whoever left before the first round still brought a deck: entries lead the join. */
  private broughtTo(id: number): Promise<BroughtDeck[]> {
    return this.rows<BroughtDeck>(
      `select leader, base, max(aspect) as aspect, count(*)::int as entries,
              min(rank)::int as best,
              sum(wins)::int as wins, sum(losses)::int as losses, sum(draws)::int as draws,
              sum(won)::int as won, sum(lost)::int as lost
       from (
         select ${LEADER} as leader, ${BASE} as base, min(${ASPECT}) as aspect, e.rank,
                ${RECORD.wins} as wins, ${RECORD.losses} as losses, ${RECORD.draws} as draws,
                coalesce(sum(m.wins) filter (where m.opponent_entry_id is not null), 0) as won,
                coalesce(sum(m.losses) filter (where m.opponent_entry_id is not null), 0) as lost
         from entries e
         ${DECK_CARDS}
         left join matches m on m.entry_id = e.id
         where e.tournament_id = :id and ${KNOWN}
         group by e.id, 1, 2
       ) brought
       group by leader, base
       order by entries desc, leader, base`,
      id
    )
  }

  private decksOfField(id: number): Promise<FieldDeck[]> {
    return this.rows<FieldDeck>(
      `with ${EVENT}
       select ${LEADER} as leader, ${BASE} as base, max(${ASPECT}) as aspect,
              sum(${WEIGHT})::float8 as weight, sum(power(${WEIGHT}, 2))::float8 as squares
       ${FROM_FIELD}
       where ${KNOWN}
       group by 1, 2`,
      id
    )
  }

  private async cardsOf(id: number): Promise<{ decks: number; played: PlayedCard[] }> {
    const played = await this.rows<PlayedCard & { ofAll: number }>(
      `with lists as (
         select e.id from entries e where e.tournament_id = :id and ${COUNTABLE_DECK}
       )
       select dc.card_id as "cardId", min(dc.name) as name,
              count(distinct dc.entry_id)::int as decks,
              round(avg(dc.quantity), 2)::float8 as "averageCopies",
              (select count(*) from lists)::int as "ofAll"
       from deck_cards dc
       join lists on lists.id = dc.entry_id
       where dc.zone = 'main'
       group by dc.card_id`,
      id
    )
    return {
      decks: played[0]?.ofAll ?? 0,
      played: played.map(({ ofAll, ...card }) => card),
    }
  }

  private async cardsOfField(id: number) {
    const [weighed] = await this.rows<{ weight: number; squares: number }>(
      `with ${EVENT}
       select sum(${WEIGHT})::float8 as weight, sum(power(${WEIGHT}, 2))::float8 as squares
       ${FROM_FIELD}
       where ${COUNTABLE_DECK}`,
      id
    )
    const cards = await this.rows<{ cardId: number | null; weight: number }>(
      `with ${EVENT}, slots as (
         select distinct dc.card_id, dc.entry_id, ${WEIGHT} as weight
         ${FROM_FIELD}
         join deck_cards dc on dc.entry_id = e.id and dc.zone = 'main'
         where ${COUNTABLE_DECK}
       )
       select card_id as "cardId", sum(weight)::float8 as weight from slots group by card_id`,
      id
    )
    return {
      weighed: weightOf([weighed]),
      weights: new Map(cards.map((card) => [card.cardId, card.weight])),
    }
  }

  private async rows<Row>(sql: string, id: number): Promise<Row[]> {
    const result = await transactionService.getTransaction().rawQuery(sql, { id })
    return result.rows
  }
}

/** How many lists it is worth having read: fewer than there are, when the old ones weigh less. */
function weightOf(parts: { weight: number; squares: number }[]): Weighed {
  let total = 0
  let squares = 0
  for (const part of parts) {
    total += part.weight
    squares += part.squares
  }
  return total > 0 ? { total, effective: total ** 2 / squares } : NOTHING
}

function gapOf(here: number, ofAll: number, weight: number | null, field: Weighed): Gap {
  const share = percent(here, ofAll)
  if (weight === null) return { share, fieldShare: null, delta: null }

  const fieldShare = percent(weight, field.total)
  return { share, fieldShare, delta: round(share - fieldShare) }
}

function sideOfChance(seen: number, drawn: number, { fieldShare }: Gap, field: Weighed) {
  const side = beyondChance(
    { seen, drawn },
    { share: (fieldShare ?? 0) / 100, field: field.effective }
  )
  // Whatever one person brings, they are one person.
  return side === 'more' && seen < SEVERAL ? null : side
}

const widestFirst = <Row extends Gap>(rows: Row[]) =>
  [...rows].sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))

const onlyTheGap = (deck: TournamentDeck): DeckGap => ({
  leader: deck.leader,
  base: deck.base,
  aspect: deck.aspect,
  entries: deck.entries,
  share: deck.share,
  fieldShare: deck.fieldShare,
  delta: deck.delta,
})

const percent = (part: number, whole: number) => (whole > 0 ? round((part / whole) * 100) : 0)
const round = (value: number) => Number(value.toFixed(2))

type BroughtDeck = MatchRecord & {
  leader: string
  base: string
  aspect: string
  entries: number
  best: number | null
  won: number
  lost: number
}
type FieldDeck = { leader: string; base: string; aspect: string; weight: number; squares: number }
type PlayedCard = { cardId: number | null; name: string; decks: number; averageCopies: number }

const RECORD = recordSql('m')

const DECK_CARDS = `
  left join cards lc on lc.id = e.leader_card_id
  left join cards bc on bc.id = e.base_card_id`

const EVENT = `event as (
  select id, "set", format, date_trunc('week', "date")::date as week
  from tournaments where id = :id
)`

const FROM_FIELD = `
  from event
  join tournaments t on t."set" = event."set" and t.format = event.format
    and t.id <> event.id and t."date" < event.week + 7
  join entries e on e.tournament_id = t.id
  ${DECK_CARDS}`

/** Halved for every week behind the event's; see KEPT_EACH_WEEK. */
const WEIGHT = `power(${KEPT_EACH_WEEK}::float8, (event.week - date_trunc('week', t."date")::date) / 7)`

const NOTHING: Weighed = { total: 0, effective: 0 }
const SEVERAL = 2
const GAPS_SHOWN = 5
const CARDS_SHOWN = 12
