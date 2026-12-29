import type { DeckScore } from '#managers/meta_manager'
import { sharedCardsSlide, townOf } from '#managers/social/event_posts'
import type SocialSources from '#managers/social/sources'
import { SHARED_CARDS, type BroughtDeck, type Finisher, type Room } from '#managers/social/sources'
import {
  BARS,
  FEWEST_COVERED,
  ROWS,
  STRIPS,
  captionOf,
  closed,
  count,
  daysAfter,
  deckName,
  deckRow,
  fieldShare,
  longDate,
  ordinal,
  percent,
  shortName,
  socialDeck,
  type Composed,
} from '#managers/social/words'
import UpcomingManager, { type UpcomingEvent } from '#managers/upcoming_manager'
import type { FeedSlide, RowsSlide } from '#constants/social'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import { previousWeek, today, weekEnd, type IsoDate } from '#constants/weeks'

/** The posts around a big event: what to expect there, and what came out of the room. */
export default class BigEventPosts {
  constructor(private sources: SocialSources) {}

  /** Before one of the coming weekend: who will be there, who wins, and who is growing. */
  async preview(day: IsoDate): Promise<Composed | null> {
    const events = await bigEventsAhead(day)
    if (events.length === 0) return null

    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    if (scores.length < BARS) return null

    const art = await this.sources.leaderArt()
    const [event] = events
    const note = `Premier, ${era}, the latest weeks counting most`
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: `What to expect in ${placeOf(event)}`,
        note: `${event.tier}, ${longDate(event.date)}`,
        bars: scores.slice(0, BARS).map((deck) => ({
          deck: socialDeck(deck, art),
          value: deck.metaRelevance,
          figure: fieldShare(deck),
          name: shortName(deck.leader),
          detail: deck.base,
        })),
      },
    ]
    const winning = scores
      .filter((deck) => deck.band === 'above')
      .sort((a, b) => b.metaWinPercentage - a.metaWinPercentage)
    if (winning.length >= FEWEST_COVERED) {
      slides.push({
        kind: 'rows',
        title: 'The ones to beat',
        note,
        columns: ['of the field', 'wins'],
        rows: winning
          .slice(0, ROWS)
          .map((deck) => deckRow(deck, [fieldShare(deck), percent(deck.metaWinPercentage)], art)),
      })
    }
    const growing = scores
      .filter((deck) => deck.movement === 'up' && gainOf(deck) >= GAIN_WORTH_TELLING)
      .sort((a, b) => gainOf(b) - gainOf(a))
    if (growing.length >= FEWEST_COVERED) slides.push(growingRows(growing, era, art))

    return {
      kind: 'preview',
      slides: closed(slides, 'preview'),
      caption: captionOf('preview', {
        opening: `${placeOf(event)} is next: ${event.tier}, ${longDate(event.date)}. This is what people are bringing right now. What will you bring?`,
        lines: [
          ...scores
            .slice(0, BARS)
            .map((deck) => `${deckName(deck)}: ${fieldShare(deck)} of the field`),
          ...events
            .slice(1)
            .map((other) => `Also on: ${other.tier} in ${placeOf(other)}, ${other.country}`),
        ],
        italian: 'Questo weekend si gioca un torneo grande: ecco cosa aspettarsi. Tu cosa porti?',
      }),
      subjects: [],
    }
  }

  /** After one: what everybody brought, and what got through the first cut. */
  async room(day: IsoDate): Promise<Composed | null> {
    const winner = await this.sources.bigWinnerOf(previousWeek(day))
    const room = winner && (await this.sources.roomOf(winner.tournamentId))
    if (!room) return null

    const judged = room.decks.filter((deck) => deck.brought >= BROUGHT_TO_JUDGE).slice(0, ROWS)
    if (judged.length < FEWEST_COVERED) return null

    const odds = room.cut / winner.players
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: `What ${count(winner.players)} players brought`,
        note: `${winner.event} in ${winner.place}`,
        bars: room.decks.slice(0, BARS).map(({ deck, brought }) => ({
          deck,
          value: brought,
          figure: String(brought),
          name: shortName(deck.leader!),
          detail: deck.base,
        })),
      },
      throughRows(judged, room, odds),
    ]
    const through = await this.sources.throughTheCut(winner.tournamentId)
    const alone = strangersAmong(through, room, winner.players)
    if (alone.length >= FEWEST_COVERED) {
      slides.push({
        kind: 'strips',
        title: 'Almost nobody brought them',
        note: `And they made the top ${room.cut} in ${townOf(winner)}`,
        strips: alone.slice(0, STRIPS).map(({ finisher, brought }) => ({
          deck: finisher.deck,
          name: shortName(finisher.deck.leader!),
          detail: `${ordinal(finisher.rank)}, ${finisher.player}. ${broughtBy(brought)}`,
        })),
      })
    }
    const best = through.filter((finisher) => finisher.rank <= 8 && finisher.hasList)
    const shared = await this.sources.sharedCards(best, 'main')
    // Two lists out of eight with the same card have nothing in common.
    if (shared.length === SHARED_CARDS && shared.at(-1)!.lists >= FEWEST_COVERED) {
      slides.push(
        sharedCardsSlide(shared, best.length, {
          title: 'What the top 8 had in common',
          note: `The cards the best lists of ${townOf(winner)} share the most`,
        })
      )
    }

    return {
      kind: 'room',
      slides: closed(slides, 'room'),
      caption: captionOf('room', {
        opening: `${count(winner.players)} players in ${townOf(winner)}, and ${room.cut} got through. Some decks did it far more than others.`,
        lines: judged.map(
          ({ deck, brought, made }) =>
            `${deckName(deck)}: ${brought} brought it, ${made} got through`
        ),
        italian: 'Cosa hanno portato, e cosa è passato davvero. Il tuo mazzo com’è andato?',
      }),
      subjects: [],
    }
  }
}

/** Nobody says how many will come, but the publisher's own events are the ones that fill halls. */
async function bigEventsAhead(day: IsoDate): Promise<UpcomingEvent[]> {
  const sunday = weekEnd(day)
  // Nobody can go to a weekend that is over.
  if (sunday < today()) return []

  const events = await new UpcomingManager().announcedBetween(daysAfter(day, 1), sunday, {
    format: DEFAULT_FORMAT,
  })
  return events.filter((event) => BIG_TIER.test(event.tier))
}

const placeOf = ({ city, country }: UpcomingEvent) => city.split(' - ')[0] || country

const gainOf = (deck: DeckScore) => deck.recentPercentage - deck.metaPercentage

const growingRows = (growing: DeckScore[], era: string, art: Map<string, string>): RowsSlide => ({
  kind: 'rows',
  title: 'And still growing',
  note: `Share of the decks in Premier, ${era}`,
  columns: ['whole set', 'now'],
  rows: growing.slice(0, ROWS).map((deck) => ({
    ...deckRow(deck, [percent(deck.metaPercentage), percent(deck.recentPercentage)], art),
    // The colour of a rate would say here that growing is winning.
    tone: null,
  })),
})

/** The most brought, from the one that got through most often. */
function throughRows(judged: BroughtDeck[], room: Room, odds: number): RowsSlide {
  const byRate = [...judged].sort((a, b) => rateOf(b) - rateOf(a))
  return {
    kind: 'rows',
    title: `Who made the top ${room.cut}`,
    note: `Of everybody in the room, ${Math.round(odds * 100)}% did`,
    columns: ['brought', 'made it'],
    rows: byRate.map((entry) => ({
      deck: entry.deck,
      name: shortName(entry.deck.leader!),
      detail: entry.deck.base ?? '',
      figures: [String(entry.brought), `${Math.round(rateOf(entry) * 100)}%`],
      tone: beyondChance(entry, odds),
    })),
  }
}

const rateOf = ({ brought, made }: BroughtDeck) => made / brought

/** Coloured only where that many would hardly have got through, or stayed out, by luck. */
function beyondChance({ brought, made }: BroughtDeck, odds: number): 'above' | 'below' | null {
  const gap = made - brought * odds
  const byLuck = Z95 * Math.sqrt(brought * odds * (1 - odds))
  if (Math.abs(gap) <= byLuck) return null
  return gap > 0 ? 'above' : 'below'
}

type Stranger = { finisher: Finisher; brought: number }

/** Who got through with a leader that one player in a hundred brought, once a leader. */
function strangersAmong(through: Finisher[], room: Room, players: number): Stranger[] {
  const byLeader = new Map<string, number>()
  for (const { deck, brought } of room.decks) {
    byLeader.set(deck.leader!, (byLeader.get(deck.leader!) ?? 0) + brought)
  }

  const strangers = new Map<string, Stranger>()
  for (const finisher of through) {
    const { leader } = finisher.deck
    if (leader === null || strangers.has(leader)) continue
    const brought = byLeader.get(leader) ?? 0
    if (brought <= players * HARDLY_ANYBODY) strangers.set(leader, { finisher, brought })
  }
  return [...strangers.values()].sort((a, b) => a.brought - b.brought)
}

const broughtBy = (brought: number) => (brought === 1 ? 'The only one' : `One of ${brought}`)

/** "Sector Qualifier", "Regional Championship", "Galactic Championship". */
const BIG_TIER = /^(Sector|Regional|Galactic)\b/
/** With fewer, one player more or less turns the figure upside down. */
const BROUGHT_TO_JUDGE = 7
const HARDLY_ANYBODY = 0.01
/** In points of the field: half a point is a deck more in a room of two hundred. */
const GAIN_WORTH_TELLING = 0.5
const Z95 = 1.96
