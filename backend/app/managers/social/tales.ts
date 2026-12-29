import type SocialSources from '#managers/social/sources'
import {
  PLAYERS_WORTH_TELLING,
  entryKey,
  featOf,
  hasDeck,
  type Finisher,
  type PlayedMatch,
  type Unlikely,
} from '#managers/social/sources'
import {
  FEWEST_COVERED,
  STRIPS,
  captionOf,
  closed,
  count,
  deckName,
  evenly,
  ordinal,
  shortName,
  socialDeck,
  weekKey,
  type Composed,
} from '#managers/social/words'
import type { FeedSlide, JourneySlide } from '#constants/social'
import { previousWeek, weekEnd, type IsoDate } from '#constants/weeks'

/** The posts about what nobody expected: the decks, and how somebody got there. */
export default class Tales {
  constructor(private sources: SocialSources) {}

  /** Last weekend's top 8s with leaders hardly anybody plays, and their lists. */
  async underdogs(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const unlikely = await this.sources.unlikelyTopEights(day)
    const fresh = unlikely.filter((finisher) => !told.has(underdogKey(finisher))).slice(0, STRIPS)
    if (fresh.length < FEWEST_COVERED) return null

    const { era } = await this.sources.scopeOn(day)
    const slides: FeedSlide[] = [
      {
        kind: 'strips',
        title: 'Nobody saw them coming',
        note: 'Last weekend’s top 8s with leaders hardly anybody plays',
        strips: fresh.map((finisher) => ({
          deck: finisher.deck,
          name: shortName(finisher.deck.leader!),
          detail: `${ordinal(finisher.rank)} of ${finisher.players}, ${finisher.player}`,
        })),
      },
      {
        kind: 'rows',
        title: 'How rare are they?',
        note: `Out of ${count(fresh[0].ofAll)} lists in Premier, ${era}`,
        columns: ['lists', 'finished'],
        rows: fresh.map((finisher) => ({
          deck: finisher.deck,
          name: shortName(finisher.deck.leader!),
          detail: `${subtitleOf(finisher)}, ${finisher.deck.base}`,
          figures: [String(finisher.lists), ordinal(finisher.rank)],
          tone: null,
        })),
      },
    ]
    const withList = fresh.filter((finisher) => finisher.hasList)
    for (const finisher of withList.slice(0, UNDERDOG_LISTS)) {
      slides.push(await this.sources.listOf(finisher, day))
    }

    return {
      kind: 'underdogs',
      slides: closed(slides, 'underdogs'),
      caption: captionOf('underdogs', {
        opening:
          'You do not need the deck everybody plays. These leaders are in fewer than one list in a hundred, and last weekend they made a top 8.',
        lines: fresh.map(
          (finisher) =>
            `${finisher.deck.leader} · ${finisher.player}, ${ordinal(finisher.rank)} of ${finisher.players} · ${listsOf(finisher.lists)}`
        ),
        italian:
          'I leader che non gioca nessuno, e che lo scorso weekend sono arrivati in top 8. Quale provi?',
      }),
      subjects: fresh.map(underdogKey),
    }
  }

  /**
   * How somebody won, match by match and with who sat across the table. A big event is
   * always told; otherwise it is one week in two, and only a road that has a tale in it.
   */
  async journey(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const week = previousWeek(day)
    const big = await this.sources.bigWinnerOf(week)
    if (!big && told.has(weekKey('journey', week))) return null

    const winners = big ? [big] : await this.sources.winnersBetween(week, weekEnd(week))
    const worthIt = winners.filter(
      (winner) => hasDeck(winner) && winner.players >= PLAYERS_WORTH_TELLING
    )
    const unlikelyTopEights = await this.sources.unlikelyTopEights(day)
    const unlikely = new Set(unlikelyTopEights.map(entryKey))
    const roads: Road[] = []
    for (const winner of worthIt) {
      const matches = await this.sources.matchesOf(winner)
      // Some events publish the standings and not the pairings.
      if (matches.length < FEWEST_MATCHES) continue
      roads.push({ winner, matches, isUnlikely: unlikely.has(entryKey(winner)) })
    }

    const [best] = roads.filter(hasTale).sort((a, b) => taleOf(a) - taleOf(b))
    if (best) return this.journeyOf(best, TALES[taleOf(best)].headline, day)
    return big && roads.length > 0 ? this.journeyOf(roads[0], 'The road to the title.', day) : null
  }

  private async journeyOf(
    { winner, matches }: Road,
    headline: string,
    day: IsoDate
  ): Promise<Composed> {
    const art = await this.sources.leaderArt()
    const pages = evenly(matches, MATCHES_A_PAGE)
    const slides: FeedSlide[] = [
      {
        kind: 'spotlight',
        deck: winner.deck,
        headline,
        figures: [
          { value: winner.record!, label: 'in matches' },
          { value: count(winner.players), label: 'players' },
          { value: String(decksBeaten(matches)), label: 'different decks beaten' },
        ],
      },
      ...pages.map((page, index): JourneySlide => ({
        kind: 'journey',
        title:
          pages.length > 1 ? `Round by round, ${index + 1} of ${pages.length}` : 'Round by round',
        note: `${winner.player} ${featOf(winner)}`,
        matches: page.map((match) => stepOf(match, art)),
      })),
    ]
    if (winner.hasList) {
      slides.push(await this.sources.listOf(winner, day))
      const choices = await this.sources.choicesOf(winner, day)
      if (choices) slides.push(choices)
    }

    return {
      kind: 'journey',
      slides: closed(slides, 'journey'),
      caption: captionOf('journey', {
        opening: `${headline} ${winner.player} ${featOf(winner)} with ${deckName(winner.deck)}. This is everybody they met on the way.`,
        lines: matches.map(inWords),
        italian: 'Turno per turno: chi ha incontrato, con che mazzo e com’è finita.',
      }),
      subjects: [],
    }
  }
}

/** Somebody's matches at the event they won. */
type Road = { winner: Finisher; matches: PlayedMatch[]; isUnlikely: boolean }

/** What makes a road worth telling, the best tale first. */
const TALES: { headline: string; isIn: (road: Road) => boolean }[] = [
  { headline: 'Nobody plays it. It won.', isIn: (road) => road.isUnlikely },
  { headline: 'Lost round one. Won it all.', isIn: (road) => lostRoundOne(road.matches) },
  { headline: 'Beat the one who beat them.', isIn: (road) => tookItBack(road.matches) },
]

const taleOf = (road: Road) => TALES.findIndex((tale) => tale.isIn(road))
const hasTale = (road: Road) => taleOf(road) !== -1

/** After a bye the first match played is not the first round. */
export const lostRoundOne = ([first]: PlayedMatch[]) =>
  first?.round === 'Round 1' && first.result === 'loss'

/** Lost to somebody and met them again, in the bracket as a rule, for another ending. */
function tookItBack(matches: PlayedMatch[]): boolean {
  const beatThem = new Set<number>()
  for (const { result, opponent } of matches) {
    if (result === 'loss') beatThem.add(opponent.entryId)
    if (result === 'win' && beatThem.has(opponent.entryId)) return true
  }
  return false
}

const decksBeaten = (matches: PlayedMatch[]) =>
  new Set(
    matches
      .filter(({ result }) => result === 'win')
      .map(({ opponent }) => `${opponent.leader}|${opponent.base}`)
  ).size

function stepOf(
  { round, result, wins, losses, opponent }: PlayedMatch,
  art: Map<string, string>
): JourneySlide['matches'][number] {
  const deck = socialDeck(opponent, art)
  const finish = opponent.rank === null ? '' : `, finished ${ordinal(opponent.rank)}`
  return {
    round: roundLabel(round),
    deck,
    opponent: opponent.playerName,
    detail: `${deckName(deck)}${finish}`,
    result,
    score: result === 'draw' ? null : `${wins}-${losses}`,
  }
}

/** "R3: beat Somebody (Lando Calrissian Vigilance) 2-1" */
function inWords({ round, result, wins, losses, opponent }: PlayedMatch): string {
  const against = `${opponent.playerName} (${deckName(socialDeck(opponent, new Map()))})`
  if (result === 'draw') return `${roundLabel(round)}: drew with ${against}`
  return `${roundLabel(round)}: ${result === 'win' ? 'beat' : 'lost to'} ${against} ${wins}-${losses}`
}

/** "R3" for the swiss rounds, "QF" and the like once the bracket starts. */
const roundLabel = (name: string) => BRACKET_ROUNDS[name] ?? name.replace('Round ', 'R')

const underdogKey = (finisher: Finisher) => `underdog:${finisher.deck.leader}`

/** "Bald and Beautiful": it tells one Asajj Ventress from the others. */
const subtitleOf = ({ deck }: Unlikely) => deck.leader!.split(', ').slice(1).join(', ')

const listsOf = (lists: number) => (lists === 1 ? 'the only list' : `one of ${lists} lists`)

const BRACKET_ROUNDS: Record<string, string> = {
  'Top 16': 'T16',
  'Quarterfinals': 'QF',
  'Semifinals': 'SF',
  'Finals': 'F',
}
const UNDERDOG_LISTS = 4
const FEWEST_MATCHES = 4
const MATCHES_A_PAGE = 9
