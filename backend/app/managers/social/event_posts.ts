import UpcomingManager, { type UpcomingEvent } from '#managers/upcoming_manager'
import type SocialSources from '#managers/social/sources'
import { entryKey, featOf, hasDeck, type Finisher, type SharedCard } from '#managers/social/sources'
import {
  BARS,
  FEWEST_COVERED,
  ROWS,
  STRIPS,
  SATURDAY,
  captionOf,
  closed,
  count,
  daysAfter,
  deckName,
  evenly,
  longDate,
  ordinal,
  shortName,
  weekdayOf,
  type Composed,
} from '#managers/social/words'
import type {
  AgendaSlide,
  CardsSlide,
  ChoicesSlide,
  FeedSlide,
  SocialDeck,
} from '#constants/social'
import { previousWeek, today, weekEnd, weekStart, type IsoDate } from '#constants/weeks'

/** The posts about tournaments: who won them, with what, and where the next ones are. */
export default class EventPosts {
  constructor(private sources: SocialSources) {}

  /**
   * Saturday tells who won so far in the week and was in no post yet. Monday tells the
   * weekend whole, with the American events that ended after Saturday's post was out.
   */
  async winners(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    if (weekdayOf(day) !== SATURDAY) return this.wholeWeekend(previousWeek(day))

    const soFar = await this.sources.winnersBetween(weekStart(day), day)
    const fresh = soFar.filter((winner) => !told.has(entryKey(winner)))
    if (fresh.length === 0) return null

    // An event of the middle of the week is told with them, and the day's name would be wrong.
    const isAllToday = fresh.every((winner) => winner.date === day)
    const title = isAllToday ? 'Saturday’s winners' : 'The week’s winners'
    const posters = fresh.filter(hasDeck).slice(0, POSTERS)
    const slides: FeedSlide[] = []
    if (fresh.length >= FEWEST_COVERED) slides.push(namesCover(title, fresh))
    slides.push(...posters.map(winnerPoster))
    if (fresh.length > posters.length) slides.push(...winnerRows(fresh))

    return {
      kind: 'winners',
      slides: closed(slides, 'winners'),
      caption: captionOf('winners', {
        opening:
          fresh.length === 1
            ? `${title}: one tournament, one champion.`
            : `${title}: ${fresh.length} Premier tournaments, ${fresh.length} champions. Know one of them? Tag them.`,
        lines: fresh.map(winnerLine),
        italian: 'Tutti i vincitori, con mazzi e liste, sono sul sito: link in bio.',
      }),
      subjects: fresh.map(entryKey),
    }
  }

  private async wholeWeekend(week: IsoDate): Promise<Composed | null> {
    const winners = await this.sources.winnersBetween(week, weekEnd(week))
    if (winners.length === 0) return null

    const leaders = leadersByWins(winners.filter(hasDeck))
    const slides: FeedSlide[] = []
    if (leaders.length >= FEWEST_COVERED) slides.push(winsCover(leaders, winners))
    slides.push(...winnerRows(winners))
    slides.push(...winners.filter(hasDeck).slice(0, POSTERS_ON_MONDAY).map(winnerPoster))

    const best = leaders[0]
    return {
      kind: 'winners',
      slides: closed(slides, 'winners'),
      caption: captionOf('winners', {
        opening:
          best && best.wins > 1
            ? `${shortName(best.deck.leader!)} won ${best.wins} of the weekend’s ${winners.length} Premier tournaments. Here is every champion.`
            : `The weekend in ${winners.length} Premier tournaments. Here is every champion.`,
        lines: winners.map(winnerLine),
        italian: 'Tutti i campioni del weekend, con le loro liste, sono sul sito: link in bio.',
      }),
      subjects: winners.map(entryKey),
    }
  }

  /** The biggest event of last weekend: its top 8, and the lists of the best four. */
  async podium(day: IsoDate): Promise<Composed | null> {
    const week = previousWeek(day)
    const finishers = await this.sources.topEightsBetween(week, weekEnd(week))
    const biggest = finishers.filter(
      ({ tournamentId }) => tournamentId === finishers[0].tournamentId
    )
    const topEight = biggest.filter(hasDeck)
    if (topEight.length < FEWEST_COVERED) return null

    const [first] = topEight
    const slides: FeedSlide[] = [
      {
        kind: 'strips',
        title: `Top 8 in ${townOf(first)}`,
        note: `${first.event}, ${count(first.players)} players`,
        strips: topEight.map((finisher) => ({
          deck: finisher.deck,
          name: finisher.player,
          detail: `${ordinal(finisher.rank)}, ${deckName(finisher.deck)}`,
        })),
      },
    ]
    slides.push(...(await this.bestLists(topEight.slice(0, PODIUM_LISTS), day)))

    return {
      kind: 'podium',
      slides: closed(slides, 'podium'),
      caption: captionOf('podium', {
        opening: `The biggest Premier event of the weekend: ${count(first.players)} players in ${first.place}. This is the top 8, with the best lists card by card.`,
        lines: topEight.map(
          (finisher) => `${finisher.rank}. ${finisher.player} · ${deckName(finisher.deck)}`
        ),
        italian: 'La top 8 del torneo più grande del weekend, con le liste. Quale porteresti?',
      }),
      subjects: [],
    }
  }

  /** Each list, and after the first that is unlike the others of its deck, what is unlike in it. */
  private async bestLists(finishers: Finisher[], day: IsoDate): Promise<FeedSlide[]> {
    const slides: FeedSlide[] = []
    let different: ChoicesSlide | null = null
    for (const finisher of finishers) {
      if (!finisher.hasList) continue
      slides.push(await this.sources.listOf(finisher, day))

      if (different) continue
      different = await this.sources.choicesOf(finisher, day)
      if (different) slides.push(different)
    }
    return slides
  }

  /** The lists that won last weekend, one a slide, from the biggest event down. */
  async lists(day: IsoDate): Promise<Composed | null> {
    const week = previousWeek(day)
    const winners = await this.sources.winnersBetween(week, weekEnd(week))
    const withList = winners.filter((winner) => winner.hasList)
    if (withList.length === 0) return null

    const shown = withList.slice(0, LISTS)
    const slides: FeedSlide[] = []
    for (const winner of shown) slides.push(await this.sources.listOf(winner, day))
    if (withList.length >= FEWEST_COVERED) {
      const weekend = `${withList.length} lists that won the weekend`
      const main = await this.sources.sharedCards(withList, 'main')
      const side = await this.sources.sharedCards(withList, 'side')
      slides.unshift(
        sharedCardsSlide(main, withList.length, {
          title: 'The cards behind the wins',
          note: `The most common in the ${weekend}`,
        })
      )
      slides.push(
        sharedCardsSlide(side, withList.length, {
          title: 'And in their sideboards',
          note: `What the ${weekend} keep for the second game`,
        })
      )
    }

    return {
      kind: 'lists',
      slides: closed(slides, 'lists'),
      caption: captionOf('lists', {
        opening: 'The lists that won the weekend, card by card. Save the one you want to try.',
        lines: shown.map((winner) => `${winner.player} · ${deckName(winner.deck)}`),
        italian:
          'Le liste vincenti del weekend, carta per carta. Sul sito si copiano con un tocco.',
      }),
      subjects: shown.map(entryKey),
    }
  }

  /** The weekend ahead or, when nothing is on, the next days somebody plays. */
  async calendar(day: IsoDate): Promise<Composed | null> {
    const sunday = weekEnd(day)
    // Nobody can go to a weekend that is over.
    if (sunday < today()) return null

    const upcoming = new UpcomingManager()
    const weekend = await upcoming.announcedBetween(daysAfter(day, 1), sunday)
    const events =
      weekend.length > 0
        ? weekend
        : nextDaysOf(
            await upcoming.announcedBetween(
              daysAfter(sunday, 1),
              daysAfter(sunday, DAYS_LOOKED_AHEAD)
            )
          )
    if (events.length < FEWEST_COVERED) return null

    const countries = new Set(events.map((event) => event.country)).size
    const isThisWeekend = weekend.length > 0
    const title = isThisWeekend ? 'Where to play this weekend' : 'Where to play next'
    const slides = evenly(events, EVENTS_A_PAGE).map((page): AgendaSlide => ({
      kind: 'agenda',
      title,
      note: `${events.length} tournaments in ${countries} countries`,
      days: byDay(page),
    }))

    return {
      kind: 'calendar',
      slides: closed(slides, 'calendar'),
      caption: captionOf('calendar', {
        opening: `${title}: ${events.length} Star Wars: Unlimited tournaments in ${countries} countries. Which one are you going to?`,
        lines: events.map((event) => `${longDate(event.date)} · ${townAndCountry(event)}`),
        italian: 'I prossimi tornei, città per città. Tu a quale vai?',
      }),
      subjects: [],
    }
  }
}

export const sharedCardsSlide = (
  cards: SharedCard[],
  lists: number,
  { title, note }: { title: string; note: string }
): CardsSlide => ({
  kind: 'cards',
  title,
  note,
  cards: cards.map((card) => ({
    name: card.name,
    art: card.art,
    figure: `${card.lists} of ${lists} lists`,
  })),
})

const namesCover = (title: string, winners: Finisher[]): FeedSlide => ({
  kind: 'strips',
  title,
  note: played(winners),
  strips: winners.slice(0, STRIPS).map((winner) => ({
    deck: winner.deck,
    name: winner.player,
    detail: deckName(winner.deck),
  })),
})

const winsCover = (leaders: LeaderWins[], winners: Finisher[]): FeedSlide => ({
  kind: 'bars',
  title: 'Who won the weekend',
  note: played(winners),
  bars: leaders.slice(0, BARS).map(({ deck, wins }) => ({
    deck,
    value: wins,
    figure: String(wins),
    name: shortName(deck.leader!),
    detail: null,
  })),
})

const played = (winners: Finisher[]) => {
  const players = winners.reduce((sum, winner) => sum + winner.players, 0)
  return `${winners.length} Premier tournaments, ${count(players)} players`
}

type LeaderWins = { deck: SocialDeck; wins: number }

/** By leader alone: over one weekend, leader and base together win once or twice each. */
function leadersByWins(winners: Finisher[]): LeaderWins[] {
  const byLeader = new Map<string, LeaderWins>()
  for (const { deck } of winners) {
    const known = byLeader.get(deck.leader!)
    if (known) known.wins += 1
    else byLeader.set(deck.leader!, { deck, wins: 1 })
  }
  return [...byLeader.values()].sort((a, b) => b.wins - a.wins)
}

const winnerPoster = (winner: Finisher): FeedSlide => ({
  kind: 'winner',
  player: winner.player,
  deck: winner.deck,
  feat: featOf(winner),
  figures: [
    { value: count(winner.players), label: 'players' },
    ...(winner.record ? [{ value: winner.record, label: 'in matches' }] : []),
  ],
})

/** Everybody, the ones with a poster included: this is the slide people screenshot. */
function winnerRows(winners: Finisher[]): FeedSlide[] {
  return evenly(winners, ROWS).map((rows, index, all) => ({
    kind: 'rows',
    title: all.length > 1 ? `Every winner, ${index + 1} of ${all.length}` : 'Every winner',
    note: 'From the biggest event down',
    columns: ['players'],
    rows: rows.map((winner) => ({
      deck: winner.deck,
      name: winner.player,
      detail: `${deckName(winner.deck)}, ${winner.place}`,
      figures: [count(winner.players)],
      tone: null,
    })),
  }))
}

const winnerLine = (winner: Finisher) =>
  `${winner.player} · ${deckName(winner.deck)} · ${winner.place}`

/** "Portland, OR, USA" is Portland to whoever reads a title. */
export const townOf = (finisher: Finisher) => finisher.place.split(',')[0]

/** The events of the first weekend, or weekday, that has any. */
function nextDaysOf(events: UpcomingEvent[]): UpcomingEvent[] {
  if (events.length === 0) return []
  const week = weekStart(events[0].date)
  return events.filter((event) => weekStart(event.date) === week)
}

function byDay(events: UpcomingEvent[]): AgendaSlide['days'] {
  const days = new Map<IsoDate, AgendaSlide['days'][number]>()
  for (const event of events) {
    const known = days.get(event.date) ?? { name: longDate(event.date), events: [] }
    known.events.push({
      place: townAndCountry(event),
      detail: `${event.tier || event.name}, ${event.format}`,
    })
    days.set(event.date, known)
  }
  return [...days.values()]
}

/** The listing writes "Cookeville - TN" for a town. */
const townAndCountry = ({ city, country, name }: UpcomingEvent) =>
  [city.replace(' - ', ', ') || name, country].filter(Boolean).join(', ')

const POSTERS = 6
const POSTERS_ON_MONDAY = 3
const PODIUM_LISTS = 4
const LISTS = 8
const EVENTS_A_PAGE = 9
const DAYS_LOOKED_AHEAD = 21
