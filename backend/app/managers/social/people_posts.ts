import type SocialSources from '#managers/social/sources'
import { ASPECT, BASE, FROM_ENTRIES, LEADER, PLAYERS_WORTH_TELLING } from '#managers/social/sources'
import {
  FEWEST_COVERED,
  ROWS,
  STRIPS,
  aYearBefore,
  captionOf,
  closed,
  count,
  deckName,
  socialDeck,
  storyOf,
  type Composed,
} from '#managers/social/words'
import transactionService from '#services/transaction_service'
import type { FeedSlide, SocialDeck } from '#constants/social'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import type { IsoDate } from '#constants/weeks'

/** Somebody's year at the tables. */
export type Pilot = {
  playerId: number
  name: string
  events: number
  topEights: number
  titles: number
  /** The one of their best finish. */
  deck: SocialDeck
}

type Rivals = { one: string; other: string; wins: number; losses: number; matches: number }

/** The posts about who plays, rather than about what. */
export default class PeoplePosts {
  constructor(private sources: SocialSources) {}

  /** Who won the most in the last twelve months. */
  async pilots(day: IsoDate): Promise<Composed | null> {
    const pilots = await this.bestBetween(aYearBefore(day), day)
    if (pilots.length < FEWEST_COVERED) return null

    return {
      kind: 'pilots',
      slides: closed(
        pilotSlides(pilots, 'Nobody won more than them', 'the last twelve months'),
        'pilots'
      ),
      caption: captionOf('pilots', {
        opening:
          'The players with the most Premier titles in the last twelve months. Know one of them? Tag them.',
        lines: pilots.slice(0, ROWS).map(yearInWords),
        italian: 'Chi ha vinto più tornei negli ultimi dodici mesi. Ne conosci qualcuno? Taggalo.',
      }),
      subjects: [],
    }
  }

  /** From the most titles, at events large enough for one to mean something. */
  async bestBetween(from: IsoDate, to: IsoDate): Promise<Pilot[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select "playerId", name, count(*)::int as events,
              (count(*) filter (where rank <= 8))::int as "topEights",
              (count(*) filter (where rank = 1))::int as titles,
              (array_agg(leader order by rank, players desc))[1] as leader,
              (array_agg(base order by rank, players desc))[1] as base,
              (array_agg(aspect order by rank, players desc))[1] as aspect
       from (
         select e.player_id as "playerId", p.name, e.rank, t.players,
                ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect
         ${FROM_ENTRIES}
         where t.finished and t.format = :format and t.players >= :worthTelling
           and t.date between :from and :to and ${LEADER} <> 'Unknown'
       ) finishes
       group by "playerId", name
       having count(*) filter (where rank = 1) >= :titles
       order by titles desc, "topEights" desc, events, name
       limit :limit`,
      {
        from,
        to,
        format: DEFAULT_FORMAT,
        worthTelling: PLAYERS_WORTH_TELLING,
        titles: TITLES_WORTH_TELLING,
        limit: PILOTS_READ,
      }
    )
    const art = await this.sources.leaderArt()
    return (result.rows as (Omit<Pilot, 'deck'> & DeckColumns)[]).map(
      ({ leader, base, aspect, ...pilot }) => ({
        ...pilot,
        deck: socialDeck({ leader, base, aspect }, art),
      })
    )
  }

  /** One of them on their own. */
  async pilot(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const pilots = await this.bestBetween(aYearBefore(day), day)
    const pilot = pilots.find(({ playerId }) => !told.has(`pilot:${playerId}`))
    if (!pilot) return null

    return storyOf('pilot', `pilot:${pilot.playerId}`, {
      kind: 'story-fact',
      deck: pilot.deck,
      title: 'Do you know them?',
      value: pilot.name,
      text: `won ${titlesOf(pilot)} in twelve months`,
      note: `${topEightsOf(pilot)} from ${count(pilot.events)} Premier events. Best finish with ${deckName(pilot.deck)}`,
    })
  }

  /** Two players who keep being paired. Only an even score is told: nobody asked to be teased. */
  async rivals(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const result = await transactionService.getTransaction().rawQuery(
      `select one.name as one, other.name as other, count(*)::int as matches,
              (count(*) filter (where m.winner = 'player'))::int as wins,
              (count(*) filter (where m.winner = 'opponent'))::int as losses
       from matches m
       join entries ea on ea.id = m.entry_id
       join entries eb on eb.id = m.opponent_entry_id
       join players one on one.id = ea.player_id
       join players other on other.id = eb.player_id
       join tournaments t on t.id = ea.tournament_id
       -- Both sides of a match are kept: one of the two is enough.
       where one.id < other.id and t.finished and t.date between ? and ?
       group by one.id, one.name, other.id, other.name
       having count(*) >= ? and
              abs(count(*) filter (where m.winner = 'player')
                  - count(*) filter (where m.winner = 'opponent')) <= 1
       order by matches desc, one.name`,
      [aYearBefore(day), day, MEETINGS_WORTH_TELLING]
    )
    const pairs = result.rows as Rivals[]
    const pair = pairs.find((rivals) => !told.has(rivalsKey(rivals)))
    if (!pair) return null

    const [ahead, behind] =
      pair.wins >= pair.losses ? [pair.one, pair.other] : [pair.other, pair.one]
    return storyOf('rivals', rivalsKey(pair), {
      kind: 'story-number',
      title: 'They keep finding each other',
      value: `${Math.max(pair.wins, pair.losses)}-${Math.min(pair.wins, pair.losses)}`,
      text: `${ahead} against ${behind}`,
      note: `${pair.matches} matches in twelve months. Who do you always get paired with?`,
    })
  }
}

/** The names first, then how they got there. The year in review uses them too. */
export const pilotSlides = (pilots: Pilot[], title: string, period: string): FeedSlide[] => [
  {
    kind: 'strips',
    title,
    note: `Premier titles, ${period}`,
    strips: pilots.slice(0, STRIPS).map((pilot) => ({
      deck: pilot.deck,
      name: pilot.name,
      detail: `${titlesOf(pilot)}, ${topEightsOf(pilot)}`,
    })),
  },
  {
    kind: 'rows',
    title: 'And how often they were there',
    note: `Events with ${PLAYERS_WORTH_TELLING} players or more, ${period}`,
    columns: ['top 8s', 'titles'],
    rows: pilots.slice(0, ROWS).map((pilot) => ({
      deck: pilot.deck,
      name: pilot.name,
      detail: `${pilot.events} events, best with ${deckName(pilot.deck)}`,
      figures: [String(pilot.topEights), String(pilot.titles)],
      tone: null,
    })),
  },
]

export const yearInWords = (pilot: Pilot) =>
  `${pilot.name}: ${titlesOf(pilot)}, ${topEightsOf(pilot)} from ${pilot.events} events`

type DeckColumns = { leader: string; base: string; aspect: string | null }

const titlesOf = ({ titles }: Pilot) => (titles === 1 ? '1 title' : `${titles} titles`)
const topEightsOf = ({ topEights }: Pilot) => (topEights === 1 ? '1 top 8' : `${topEights} top 8s`)

const rivalsKey = ({ one, other }: Rivals) => `rivals:${one}|${other}`

/** One title is a good day. */
const TITLES_WORTH_TELLING = 2
const PILOTS_READ = 40
const MEETINGS_WORTH_TELLING = 4
