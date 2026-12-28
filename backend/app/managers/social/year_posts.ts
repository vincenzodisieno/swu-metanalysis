import type PeoplePosts from '#managers/social/people_posts'
import { pilotSlides, yearInWords } from '#managers/social/people_posts'
import type SocialSources from '#managers/social/sources'
import {
  FROM_ENTRIES,
  LEADER,
  USUAL_ASPECT,
  hasDeck,
  type Finisher,
} from '#managers/social/sources'
import { townOf } from '#managers/social/event_posts'
import {
  BARS,
  ROWS,
  STRIPS,
  captionOf,
  closed,
  count,
  deckName,
  leaderAlone,
  shortDate,
  shortName,
  type Composed,
} from '#managers/social/words'
import { siteUrl } from '#services/site_url'
import transactionService from '#services/transaction_service'
import { YEAR_CHAPTERS, type FeedSlide, type SocialDeck, type YearChapter } from '#constants/social'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import type { IsoDate } from '#constants/weeks'

type YearLeader = { deck: SocialDeck; lists: number; titles: number }
type YearNumbers = { tournaments: number; countries: number; players: number; matches: number }

/** The year that is ending, told in its last days. */
export default class YearPosts {
  constructor(
    private sources: SocialSources,
    private people: PeoplePosts
  ) {}

  /** Null on every other day. */
  async chapter(day: IsoDate): Promise<Composed | null> {
    const chapter = chapterOf(day)
    if (chapter === 'leaders') return this.leaders(day)
    if (chapter === 'players') return this.players(day)
    if (chapter === 'events') return this.events(day)
    if (chapter === 'numbers') return this.numbers(day)
    return null
  }

  private async leaders(day: IsoDate): Promise<Composed | null> {
    const leaders = await this.leadersOf(day)
    if (leaders.length < ROWS) return null

    const byTitles = [...leaders].sort((a, b) => b.titles - a.titles)
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: `The leaders of ${yearOf(day)}`,
        note: 'The most played of the year, in Premier decks',
        bars: leaders.slice(0, BARS).map(({ deck, lists }) => ({
          deck,
          value: lists,
          figure: count(lists),
          name: shortName(deck.leader!),
          detail: null,
        })),
      },
      {
        kind: 'rows',
        title: 'And the ones who won',
        note: `Premier titles in ${yearOf(day)}, whatever the event`,
        columns: ['decks', 'titles'],
        rows: byTitles.slice(0, ROWS).map(({ deck, lists, titles }) => ({
          deck,
          name: shortName(deck.leader!),
          detail: deck.leader!.split(', ').slice(1).join(', '),
          figures: [count(lists), count(titles)],
          tone: null,
        })),
      },
    ]
    const [champion] = byTitles
    return yearPost(day, slides, {
      opening: `${shortName(leaders[0].deck.leader!)} was the most played leader of ${yearOf(day)}, and ${shortName(champion.deck.leader!)} won the most: ${champion.titles} Premier titles. Who was yours?`,
      lines: byTitles
        .slice(0, ROWS)
        .map(({ deck, titles }) => `${deck.leader}: ${count(titles)} titles`),
      italian: `I leader del ${yearOf(day)}: i più giocati e quelli che hanno vinto di più. Il tuo qual è stato?`,
    })
  }

  private async leadersOf(day: IsoDate): Promise<YearLeader[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select ${LEADER} as leader, ${USUAL_ASPECT} as aspect, count(*)::int as lists,
              (count(*) filter (where e.rank = 1))::int as titles
       ${FROM_ENTRIES}
       where t.finished and t.format = ? and t.date between ? and ? and ${LEADER} <> 'Unknown'
       group by 1
       order by lists desc, leader`,
      [DEFAULT_FORMAT, firstDayOf(day), day]
    )
    const art = await this.sources.leaderArt()
    return (result.rows as LeaderRow[]).map(({ leader, aspect, ...figures }) => ({
      deck: leaderAlone({ leader, aspect }, art),
      ...figures,
    }))
  }

  private async players(day: IsoDate): Promise<Composed | null> {
    const pilots = await this.people.bestBetween(firstDayOf(day), day)
    if (pilots.length < ROWS) return null

    const post = yearPost(day, pilotSlides(pilots, `The players of ${yearOf(day)}`, yearOf(day)), {
      opening: `Nobody won more Premier tournaments than them in ${yearOf(day)}. Know one of them? Tag them.`,
      lines: pilots.slice(0, ROWS).map(yearInWords),
      italian: `Chi ha vinto più tornei nel ${yearOf(day)}. Ne conosci qualcuno? Taggalo.`,
    })
    // The same table on a Saturday right after would say nothing new.
    return { ...post, subjects: ['pilots'] }
  }

  private async events(day: IsoDate): Promise<Composed | null> {
    const champions = await this.sources.winnersBetween(firstDayOf(day), day)
    const winners = champions.filter(hasDeck)
    if (winners.length < ROWS) return null

    const biggest = winners.slice(0, ROWS)
    const slides: FeedSlide[] = [
      {
        kind: 'strips',
        title: `The big ones of ${yearOf(day)}`,
        note: 'Who won the largest Premier events of the year',
        strips: biggest.slice(0, STRIPS).map((winner) => ({
          deck: winner.deck,
          name: winner.player,
          detail: `${townOf(winner)}, ${count(winner.players)} players`,
        })),
      },
      {
        kind: 'rows',
        title: 'The largest rooms',
        note: `Premier events of ${yearOf(day)}, by players`,
        columns: ['players'],
        rows: biggest.map((winner) => ({
          deck: winner.deck,
          name: `${townOf(winner)}, ${shortDate(winner.date)}`,
          detail: `${winner.player}, ${deckName(winner.deck)}`,
          figures: [count(winner.players)],
          tone: null,
        })),
      },
    ]
    const withList = biggest.filter((winner) => winner.hasList).slice(0, LISTS)
    for (const winner of withList) slides.push(await this.sources.listOf(winner, day))

    return yearPost(day, slides, {
      opening: `The largest Premier events of ${yearOf(day)} and who won them, with their lists. Were you there?`,
      lines: biggest.map(bigEventInWords),
      italian: `I tornei più grandi del ${yearOf(day)} e chi li ha vinti. Tu a quale c’eri?`,
    })
  }

  private async numbers(day: IsoDate): Promise<Composed | null> {
    const { tournaments, countries, players, matches } = await this.numbersOf(day)
    if (tournaments === 0) return null

    const leaders = await this.leadersOf(day)
    const pilots = await this.people.bestBetween(firstDayOf(day), day)
    const slides: FeedSlide[] = [
      {
        kind: 'tally',
        title: `${yearOf(day)} in numbers`,
        note: 'Every Star Wars: Unlimited tournament we read',
        figures: [
          { value: count(matches), label: 'matches' },
          { value: count(players), label: 'players' },
          { value: count(tournaments), label: 'tournaments' },
          { value: count(countries), label: 'countries' },
        ],
      },
      ...leaders.slice(0, 1).map(({ deck, lists }): FeedSlide => ({
        kind: 'spotlight',
        deck,
        headline: 'You saw this face everywhere.',
        figures: [{ value: count(lists), label: 'decks in a year' }],
      })),
      ...pilots.slice(0, 1).map((pilot): FeedSlide => ({
        kind: 'spotlight',
        deck: pilot.deck,
        headline: `${pilot.name}. Again.`,
        figures: [
          { value: String(pilot.titles), label: 'Premier titles' },
          { value: String(pilot.topEights), label: 'top 8s' },
          { value: String(pilot.events), label: 'events' },
        ],
      })),
    ]
    return yearPost(day, slides, {
      opening: `${count(matches)} matches, ${count(players)} players, ${count(tournaments)} tournaments, ${count(countries)} countries. Thank you for ${yearOf(day)}. What was your best moment?`,
      lines: [],
      italian: `Grazie per questo ${yearOf(day)}. Qual è stato il tuo momento più bello?`,
    })
  }

  private async numbersOf(day: IsoDate): Promise<YearNumbers> {
    const result = await transactionService.getTransaction().rawQuery(
      `with played as (
         select id, country from tournaments where finished and date between :from and :to
       )
       select (select count(*) from played)::int as tournaments,
              (select count(distinct country) from played where country <> '')::int as countries,
              (select count(distinct e.player_id)
               from entries e join played on played.id = e.tournament_id)::int as players,
              (select count(*)
               from matches m
               join rounds r on r.id = m.round_id
               join played on played.id = r.tournament_id
               where m.original and m.opponent_entry_id is not null)::int as matches`,
      { from: firstDayOf(day), to: day }
    )
    return result.rows[0]
  }
}

type LeaderRow = {
  leader: string
  aspect: string | null
  lists: number
  titles: number
}

type YearWords = { opening: string; lines: string[]; italian: string }

const yearPost = (day: IsoDate, slides: FeedSlide[], words: YearWords): Composed => ({
  kind: 'year',
  slides: closed(slides, 'year'),
  caption: captionOf(
    `${words.opening}\n\n${invitationTo(yearOf(day))}`,
    words.lines,
    words.italian
  ),
  subjects: [],
})

/** Everybody who played has a year of their own on the site; see PlayerYearManager. */
const invitationTo = (year: string) =>
  `Your own ${year} is ready too, in a picture to share: look up your name at ${siteUrl(`/${year}`, 'en')}`

const bigEventInWords = (winner: Finisher) =>
  `${townOf(winner)}, ${count(winner.players)} players: ${winner.player}, ${deckName(winner.deck)}`

export const chapterOf = (day: IsoDate): YearChapter | null =>
  (YEAR_CHAPTERS as Record<string, YearChapter>)[day.slice(5)] ?? null

const yearOf = (day: IsoDate) => day.slice(0, 4)
const firstDayOf = (day: IsoDate): IsoDate => `${yearOf(day)}-01-01`

const LISTS = 3
