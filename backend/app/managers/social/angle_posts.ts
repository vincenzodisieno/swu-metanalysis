import { Z95, type DeckScore, type DeckTrend } from '#managers/meta_manager'
import type SocialSources from '#managers/social/sources'
import {
  FROM_ENTRIES,
  LEADER,
  USUAL_ASPECT,
  featOf,
  hasDeck,
  type Finisher,
} from '#managers/social/sources'
import { matchupRows, seenFromTheOther } from '#managers/social/meta_posts'
import {
  BARS,
  FEWEST_COVERED,
  ROWS,
  STRIPS,
  aYearBefore,
  captionOf,
  closed,
  count,
  daysAfter,
  deckName,
  deckRow,
  faceKey,
  fieldShare,
  inTurn,
  leaderAlone,
  percent,
  shortDate,
  shortName,
  socialDeck,
  wholePercent,
  type Composed,
} from '#managers/social/words'
import { tournamentScope } from '#managers/sql_scope'
import transactionService from '#services/transaction_service'
import type { ListFilter } from '#constants/list_query'
import type { FeedSlide, RowsSlide, SidesSlide, SocialDeck } from '#constants/social'
import { weekEnd, weekStart, weekendOf, type IsoDate } from '#constants/weeks'

type SideName = 'light' | 'dark'
type SideLeader = { deck: SocialDeck; lists: number; topEights: number; titles: number }
/** From the most played leader. */
type Sides = Record<SideName, SideLeader[]>

/** A deck's share of the decks, a weekend after the other. */
type Course = {
  deck: DeckTrend
  weekends: { week: IsoDate; share: number }[]
  change: number
}

/** The posts that look at the same tournaments from somewhere nobody is standing. */
export default class AnglePosts {
  constructor(private sources: SocialSources) {}

  /** Heroism against Villainy: the whole set as one long match. */
  async sides(day: IsoDate): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const { light, dark } = await this.sidesOf(filters)
    const meetings = await this.meetingsOf(filters)
    const played = meetings.light + meetings.dark
    if (light.length === 0 || dark.length === 0 || played < FEWEST_MEETINGS) return null

    const verdict = verdictOf(meetings)
    const cover: SidesSlide = {
      kind: 'sides',
      title: verdict,
      note: `Premier, ${era}`,
      labels: ['decks', 'top 8s', 'titles', 'won head to head'],
      sides: [
        { name: 'Light side', deck: light[0].deck, figures: figuresOf(light, meetings.light) },
        { name: 'Dark side', deck: dark[0].deck, figures: figuresOf(dark, meetings.dark) },
      ],
    }
    return {
      kind: 'sides',
      slides: closed(
        [
          cover,
          leaderRows('The best of the light side', light, era),
          leaderRows('The best of the dark side', dark, era),
        ],
        'sides'
      ),
      caption: captionOf('sides', {
        opening: `Heroism against Villainy: ${count(played)} matches, ${count(meetings.light)} won by the light side and ${count(meetings.dark)} by the dark one. ${verdict}. Which side are you on?`,
        italian: 'Lato chiaro contro lato oscuro, in numeri. Tu da che parte stai?',
      }),
      subjects: [],
    }
  }

  private async sidesOf(filters: ListFilter[]): Promise<Sides> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select ${SIDE('lc')} as side, ${LEADER} as leader,
              ${USUAL_ASPECT} as aspect,
              count(*)::int as lists,
              (count(*) filter (where e.rank <= 8))::int as "topEights",
              (count(*) filter (where e.rank = 1))::int as titles
       ${FROM_ENTRIES}
       where t.finished and ${SIDE('lc')} is not null${scope.sql}
       group by 1, 2
       order by lists desc, leader`,
      scope.bindings
    )
    const art = await this.sources.leaderArt()
    const sides: Sides = { light: [], dark: [] }
    for (const { side, leader, aspect, ...figures } of result.rows as SideRow[]) {
      sides[side].push({ deck: leaderAlone({ leader, aspect }, art), ...figures })
    }
    return sides
  }

  /** The matches each side won off the other. Draws belong to nobody. */
  private async meetingsOf(filters: ListFilter[]): Promise<Record<SideName, number>> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select (count(*) filter (where m.winner = 'player'))::int as light,
              (count(*) filter (where m.winner = 'opponent'))::int as dark
       ${FROM_ENTRIES}
       join matches m on m.entry_id = e.id
       join entries oe on oe.id = m.opponent_entry_id
       join cards olc on olc.id = oe.leader_card_id
       where t.finished and ${SIDE('lc')} = 'light' and ${SIDE('olc')} = 'dark'${scope.sql}`,
      scope.bindings
    )
    return result.rows[0]
  }

  /** One leader, and every base people pair with it. */
  async bases(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const leaders = new Set(scores.map((score) => score.leader))
    for (const leader of leaders) {
      const decks = scores.filter(
        (score) => score.leader === leader && score.entries >= LISTS_OF_A_BASE
      )
      if (decks.length < FEWEST_COVERED) continue
      if (told.has(basesKey(leader)) || told.has(faceKey(leader))) continue
      return this.basesOf(leader, decks, era, filters, day)
    }
    return null
  }

  private async basesOf(
    leader: string,
    decks: DeckScore[],
    era: string,
    filters: ListFilter[],
    day: IsoDate
  ): Promise<Composed> {
    const art = await this.sources.leaderArt()
    const name = shortName(leader)
    const lists = decks.reduce((sum, deck) => sum + deck.entries, 0)
    const byWins = [...decks].sort((a, b) => b.metaWinPercentage - a.metaWinPercentage)
    const best = await this.sources.bestListOf(byWins[0], filters)

    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: inTurn(day, [
          `${name}, but which base?`,
          `One ${name}, many bases`,
          `Where does ${name} live?`,
        ]),
        note: `Out of ${count(lists)} lists in Premier, ${era}`,
        bars: decks.slice(0, BARS).map((deck) => ({
          deck: socialDeck(deck, art),
          value: deck.entries,
          figure: wholePercent(deck.entries, lists),
          name: deck.base,
          detail: null,
        })),
      },
      {
        kind: 'rows',
        title: 'What people play, and what wins',
        note: 'Coloured where it cannot be luck',
        columns: ['lists', 'wins'],
        rows: byWins.slice(0, ROWS).map((deck) => ({
          ...deckRow(deck, [count(deck.entries), percent(deck.metaWinPercentage)], art),
          name: deck.base,
          detail: name,
        })),
      },
    ]
    if (best) slides.push(await this.sources.listOf(best, day))

    return {
      kind: 'bases',
      slides: closed(slides, 'bases'),
      caption: captionOf('bases', {
        ...inTurn(day, [
          {
            opening: `Everybody knows ${name}. But with which base? These are the choices, and how each one does against the field. Which one is yours?`,
            italian: 'Stesso leader, basi diverse: quale si gioca e quale vince. La tua qual è?',
          },
          {
            opening: `${count(lists)} lists with ${name}, and they do not agree on the base. ${byWins[0].base} does best against the field, ${decks[0].base} is the one you will see.`,
            italian: 'La base che si vede di più non è sempre quella che vince di più.',
          },
          {
            opening: `Changing base changes everything ${name} can do. This is what each choice has been worth so far.`,
            italian: 'Cambiare base cambia il mazzo. Ecco quanto è valsa finora ogni scelta.',
          },
        ]),
        lines: byWins
          .slice(0, ROWS)
          .map(
            (deck) =>
              `${deck.base}: ${count(deck.entries)} lists, wins ${percent(deck.metaWinPercentage)}`
          ),
      }),
      subjects: [basesKey(leader)],
    }
  }

  /** The deck that went the furthest since the set came out, up or down, weekend by weekend. */
  async trajectory(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    // The weekend in progress would look like a fall.
    const lastDay = daysAfter(weekStart(day), -1)
    const trend = await this.sources.meta.getDeckTrend([
      ...filters,
      { field: 'date', operator: 'lte', value: lastDay },
    ])
    const [course] = trend.decks
      .filter((deck) => !told.has(courseKey(deck)) && !told.has(faceKey(deck.leader)))
      .map((deck) => courseOf(deck, trend.buckets.slice(-BARS), trend.decks))
      .filter((found) => found !== null)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    if (!course) return null

    const { deck, weekends, change } = course
    const name = shortName(deck.leader)
    const isRising = change > 0
    const art = await this.sources.leaderArt()
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        // The whole name: another deck of the same leader may be going the other way.
        title: `The ${isRising ? 'rise' : 'fall'} of ${deckName(deck)}`,
        note: 'Share of the Premier decks, a weekend a bar',
        bars: weekends.map(({ week, share }) => ({
          deck: socialDeck(deck, art),
          value: share,
          figure: percent(share),
          name: shortDate(weekendOf(week)),
          detail: null,
        })),
      },
    ]
    const scores = await this.sources.meta.getDeckScores(filters)
    const score = scores.find(
      (candidate) => candidate.leader === deck.leader && candidate.base === deck.base
    )
    const met = score ? await this.sources.toldMatchups(score, filters) : []
    const won = met.filter((matchup) => matchup.winPercentage > 50)
    const lost = met.filter((matchup) => matchup.winPercentage < 50).reverse()
    const reasons = isRising
      ? { title: `Who ${name} beats`, matchups: won }
      : { title: `Who beats ${name}`, matchups: lost.map(seenFromTheOther) }
    if (reasons.matchups.length >= FEWEST_COVERED) {
      slides.push(matchupRows(reasons.title, reasons.matchups, art, era))
    }
    const best = score && (await this.sources.bestListOf(score, filters))
    if (best) slides.push(await this.sources.listOf(best, day))

    const [first] = weekends
    const last = weekends.at(-1)!
    return {
      kind: 'trajectory',
      slides: closed(slides, 'trajectory'),
      caption: captionOf('trajectory', {
        opening: `${deckName(deck)} was ${percent(first.share)} of the field on ${shortDate(weekendOf(first.week))}. Now it is ${percent(last.share)}. ${isRising ? 'Are you ready for it?' : 'Would you still bring it?'}`,
        lines: weekends.map(
          ({ week, share }) => `${shortDate(weekendOf(week))}: ${percent(share)}`
        ),
        italian: isRising
          ? 'Un mazzo che weekend dopo weekend giocano sempre di più. Sei pronto ad affrontarlo?'
          : 'Un mazzo che weekend dopo weekend giocano sempre meno. Tu lo porteresti ancora?',
      }),
      subjects: [courseKey(deck)],
    }
  }

  /** What everybody was playing a year before, and what has become of it. */
  async yearAgo(day: IsoDate): Promise<Composed | null> {
    const then = await this.sources.scopeOn(aYearBefore(day))
    const now = await this.sources.scopeOn(day)
    const played = await this.sources.meta.getDeckScores(then.filters)
    const lists = played.reduce((sum, deck) => sum + deck.entries, 0)
    if (lists < FEWEST_LISTS || then.era === now.era) return null

    const scores = await this.sources.meta.getDeckScores(now.filters)
    const shareNow = new Map(scores.map((deck) => [deck.label, deck.metaRelevance]))
    const art = await this.sources.leaderArt()
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: 'One year ago today',
        note: `What everybody was playing, Premier, ${then.era}`,
        bars: played.slice(0, BARS).map((deck) => ({
          deck: socialDeck(deck, art),
          value: deck.metaRelevance,
          figure: fieldShare(deck),
          name: shortName(deck.leader),
          detail: deck.base,
        })),
      },
      {
        kind: 'rows',
        title: 'Where are they now?',
        note: `How much of the field, ${then.era} and ${now.era}`,
        columns: ['then', 'now'],
        rows: played.slice(0, ROWS).map((deck) => ({
          deck: socialDeck(deck, art),
          name: shortName(deck.leader),
          detail: deck.base,
          figures: [fieldShare(deck), shareOrGone(shareNow.get(deck.label))],
          tone: null,
        })),
      },
    ]
    const week = weekStart(aYearBefore(day))
    const winners = await this.sources.winnersBetween(week, weekEnd(week))
    const winner = winners.find((candidate) => hasDeck(candidate) && candidate.hasList)
    if (winner) slides.push(await this.sources.listOf(winner, aYearBefore(day)))

    return {
      kind: 'yearago',
      slides: closed(slides, 'yearago'),
      caption: captionOf('yearago', {
        opening: `One year ago the set was ${then.era}, and this is what you had to beat. Were you already playing?`,
        lines: played
          .slice(0, BARS)
          .map((deck) => `${deckName(deck)}: ${fieldShare(deck)} of the field`),
        italian: 'Un anno fa si giocava così. Tu c’eri già?',
      }),
      subjects: [],
    }
  }

  /** The other format, which has a few events a week: a month of them makes a post. */
  async eternal(day: IsoDate): Promise<Composed | null> {
    const since = daysAfter(day, -ETERNAL_DAYS)
    const champions = await this.sources.winnersBetween(since, day, 'Eternal')
    const winners = champions.filter(hasDeck)
    if (winners.length < FEWEST_COVERED) return null

    const slides: FeedSlide[] = [
      {
        kind: 'strips',
        title: 'Meanwhile, in Eternal',
        note: 'Every set is legal. The last month’s champions',
        strips: winners.slice(0, STRIPS).map((winner) => ({
          deck: winner.deck,
          name: winner.player,
          detail: deckName(winner.deck),
        })),
      },
    ]
    const withList = winners.filter((winner) => winner.hasList).slice(0, ETERNAL_LISTS)
    for (const winner of withList) slides.push(await this.sources.listOf(winner, day))

    return {
      kind: 'eternal',
      slides: closed(slides, 'eternal'),
      caption: captionOf('eternal', {
        opening:
          'Every card ever printed, in one format. These are the last Eternal champions, with their lists. Do you play it?',
        lines: winners.map(inOneLine),
        italian: 'E intanto in Eternal, dove valgono tutte le carte. Tu lo giochi?',
      }),
      subjects: [],
    }
  }
}

const inOneLine = (winner: Finisher) =>
  `${winner.player} ${featOf(winner)} · ${deckName(winner.deck)}`

type SideRow = {
  side: SideName
  leader: string
  aspect: string | null
  lists: number
  topEights: number
  titles: number
}

/** A few leaders of both sides, or of none, stay out of it. */
const SIDE = (leader: string) => `case
  when ${leader}.aspects @> '["Heroism"]' and not ${leader}.aspects @> '["Villainy"]' then 'light'
  when ${leader}.aspects @> '["Villainy"]' and not ${leader}.aspects @> '["Heroism"]' then 'dark'
end`

function figuresOf(leaders: SideLeader[], won: number): string[] {
  const total = (figure: 'lists' | 'topEights' | 'titles') =>
    leaders.reduce((sum, leader) => sum + leader[figure], 0)
  return [total('lists'), total('topEights'), total('titles'), won].map(count)
}

/** Only a difference that coins would not make has a winner. */
function verdictOf({ light, dark }: Record<SideName, number>): string {
  const isLuck = Math.abs(light - dark) <= Z95 * Math.sqrt(light + dark)
  if (isLuck) return 'The Force is in balance'
  return light > dark ? 'The light side is winning' : 'The dark side is winning'
}

const leaderRows = (title: string, leaders: SideLeader[], era: string): RowsSlide => ({
  kind: 'rows',
  title,
  note: `Leaders by titles, Premier, ${era}`,
  columns: ['decks', 'titles'],
  rows: [...leaders]
    .sort((a, b) => b.titles - a.titles || b.topEights - a.topEights)
    .slice(0, ROWS)
    .map(({ deck, lists, titles }) => ({
      deck,
      name: shortName(deck.leader!),
      detail: deck.leader!.split(', ').slice(1).join(', '),
      figures: [count(lists), String(titles)],
      tone: null,
    })),
})

/** Null for a deck whose first and last weekends differ by no more than chance. */
function courseOf(deck: DeckTrend, weeks: IsoDate[], all: DeckTrend[]): Course | null {
  if (weeks.length < FEWEST_COVERED) return null

  const byWeek = new Map(deck.points.map((point) => [point.bucket, point]))
  const weekends = weeks.map((week) => ({ week, share: byWeek.get(week)?.metaPercentage ?? 0 }))
  const [first, last] = [weekends[0], weekends.at(-1)!]
  const change = last.share - first.share
  const pooled = (first.share + last.share) / 200
  const spread = 1 / decksOf(all, first.week) + 1 / decksOf(all, last.week)
  const chance = Z95 * Math.sqrt(pooled * (1 - pooled) * spread) * 100
  return Math.abs(change) > chance ? { deck, weekends, change } : null
}

const decksOf = (all: DeckTrend[], week: IsoDate) =>
  all.reduce((sum, { points }) => {
    const ofWeek = points.find((point) => point.bucket === week)
    return sum + (ofWeek?.decks ?? 0)
  }, 0)

const shareOrGone = (share: number | undefined) => (share === undefined ? 'gone' : percent(share))

const basesKey = (leader: string) => `bases:${leader}`
const courseKey = ({ leader, base }: Pick<DeckTrend, 'leader' | 'base'>) =>
  `trajectory:${leader}|${base}`

const FEWEST_MEETINGS = 200
/** With fewer, a base is somebody's experiment. */
const LISTS_OF_A_BASE = 15
const FEWEST_LISTS = 100
const ETERNAL_DAYS = 28
const ETERNAL_LISTS = 4
