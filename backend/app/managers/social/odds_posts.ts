import Odds, { type FirstRoundOdds, type RecordOdds } from '#managers/social/odds'
import {
  captionOf,
  closed,
  count,
  oneIn,
  storyOf,
  wholePercent,
  type Composed,
} from '#managers/social/words'
import type { FeedSlide, LadderSlide, StoryNumberSlide } from '#constants/social'
import type { MatchResult } from '#constants/matches'
import type { IsoDate } from '#constants/weeks'

/** The posts about what a result is worth, for whoever is counting between two rounds. */
export default class OddsPosts {
  private odds = new Odds()

  /** Which records make a top 8, event size by event size. */
  async record(day: IsoDate): Promise<Composed | null> {
    const records = await this.odds.byRecord(day)
    const ladders = ROUNDS.map((rounds) => ladderOf(records, rounds)).filter(
      (ladder) => ladder.steps.length >= FEWEST_STEPS
    )
    const twoLosses = withTwoLosses(records)
    const drawInstead = withDrawInstead(records)
    if (ladders.length === 0 || !twoLosses || !drawInstead) return null

    const slides: FeedSlide[] = [
      {
        kind: 'number',
        title: 'Two losses. Still in?',
        value: chanceOf(twoLosses),
        text: `of the players who finish ${nameOf(twoLosses)} make the top 8`,
        note: `${count(twoLosses.players)} players, ${USUAL_ROUNDS} rounds. ${SAMPLE}`,
      },
      {
        kind: 'number',
        title: 'Draw one of the two instead',
        value: chanceOf(drawInstead),
        text: `of the players who finish ${nameOf(drawInstead)} make it`,
        note: `${count(drawInstead.players)} players, ${USUAL_ROUNDS} rounds. ${SAMPLE}`,
      },
      ...ladders,
    ]
    return {
      kind: 'record',
      slides: closed(slides, 'record'),
      caption: captionOf('record', {
        opening: `One loss and you are nearly always in. Two, and after six rounds it is ${chanceOf(twoLosses)}. What every record was worth in a year of Premier events with a top 8. Save it for your next tournament.`,
        lines: ladders.flatMap(({ title, steps }) => [
          `${title}:`,
          ...steps.map((step) => `${step.label}: ${step.figure}`),
        ]),
        italian: 'Con che risultato si entra in top 8? Salvalo per il prossimo torneo.',
      }),
      subjects: [],
    }
  }

  /** What losing, or winning, the first match changes. */
  async roundOne(day: IsoDate): Promise<Composed | null> {
    const first = await this.odds.byFirstRound(day)
    const lost = endedIn(first, 'loss')
    const won = endedIn(first, 'win')
    if (!lost || !won || lost.titles === 0 || lost.players < FEWEST_PLAYERS) return null

    const titles = first.reduce((sum, { titles: ofResult }) => sum + ofResult, 0)
    const steps = FIRST_RESULTS.flatMap(({ result, label }) => {
      const odds = endedIn(first, result)
      if (!odds || odds.players < FEWEST_PLAYERS) return []
      return [stepOf(label, odds)]
    })
    const slides: FeedSlide[] = [
      {
        kind: 'number',
        title: 'You lost round one. Now what?',
        value: chanceOf(lost),
        text: 'of the players who lose their first match make the top 8',
        note: `${count(lost.players)} players. ${SAMPLE}`,
      },
      {
        kind: 'ladder',
        title: 'How often they make the top 8',
        note: 'By how the first match ended',
        steps,
      },
      {
        kind: 'number',
        title: 'But do not go home yet',
        value: oneIn(lost.titles, titles),
        text: 'champions lost their first match, and won the event',
        note: `${count(lost.titles)} of ${count(titles)}. ${SAMPLE}`,
      },
    ]
    return {
      kind: 'roundone',
      slides: closed(slides, 'roundone'),
      caption: captionOf('roundone', {
        opening: `Lose the first match and you make the top 8 ${chanceOf(lost)} of the time, against ${chanceOf(won)} if you win it. And still, ${oneIn(lost.titles, titles)} champions started with a loss. Has it ever happened to you?`,
        italian:
          'Perdere il primo turno costa caro, ma qualcuno da lì ha vinto il torneo. A te è mai successo?',
      }),
      subjects: [],
    }
  }

  /** One of those figures on its own. */
  async story(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    for (const { key, figure } of await this.facts(day)) {
      if (!figure || told.has(factKey(key))) continue
      return storyOf('odds', factKey(key), { kind: 'story-number', ...figure })
    }
    return null
  }

  private async facts(day: IsoDate): Promise<{ key: string; figure: Fact | null }[]> {
    const records = await this.odds.byRecord(day)
    const first = await this.odds.byFirstRound(day)
    const lengths = await this.odds.matchLengths(day)
    const champions = await this.odds.champions(day)
    const twoLosses = withTwoLosses(records)
    const drawInstead = withDrawInstead(records)
    const lost = endedIn(first, 'loss')
    const titles = first.reduce((sum, { titles: ofResult }) => sum + ofResult, 0)

    return [
      {
        key: 'two-losses',
        figure: twoLosses && {
          title: 'Two losses. Still in?',
          value: chanceOf(twoLosses),
          text: `of the players who finish ${nameOf(twoLosses)} make the top 8`,
          note: `${count(twoLosses.players)} players. ${SAMPLE}`,
        },
      },
      {
        key: 'three-games',
        figure:
          lengths.decided < FEWEST_PLAYERS
            ? null
            : {
                title: 'Does it go to game three?',
                value: wholePercent(lengths.inThree, lengths.decided),
                text: 'of the matches are decided by the last game',
                note: `${count(lengths.decided)} matches. ${SAMPLE}`,
              },
      },
      {
        key: 'first-loss',
        figure:
          !lost || lost.titles === 0
            ? null
            : {
                title: 'Lost the first match?',
                value: oneIn(lost.titles, titles),
                text: 'champions did too, and then won the event',
                note: `${count(lost.titles)} of ${count(titles)}. ${SAMPLE}`,
              },
      },
      {
        key: 'draw',
        figure: drawInstead && {
          title: 'One loss and one draw?',
          value: chanceOf(drawInstead),
          text: `of the players who finish ${nameOf(drawInstead)} make the top 8`,
          note: `${count(drawInstead.players)} players. ${SAMPLE}`,
        },
      },
      {
        key: 'unbeaten',
        figure:
          champions.all < FEWEST_CHAMPIONS
            ? null
            : {
                title: 'Do champions ever lose?',
                value: wholePercent(champions.unbeaten, champions.all),
                text: 'of them never lost a match on the way to the title',
                note: `${count(champions.all)} champions. ${SAMPLE}`,
              },
      },
    ]
  }
}

type Fact = Omit<StoryNumberSlide, 'kind'>

/** The records people finish with the most, from the best. */
function ladderOf(records: RecordOdds[], rounds: number): LadderSlide {
  const common = records
    .filter((record) => record.rounds === rounds && record.players >= FEWEST_PLAYERS)
    .sort((a, b) => pointsOf(b) - pointsOf(a))
    .slice(0, STEPS)
  return {
    kind: 'ladder',
    title: `After ${rounds} rounds`,
    note: 'How often each record made the top 8',
    steps: common.map((record) => stepOf(nameOf(record), record)),
  }
}

type Outcome = { players: number; through: number }

const stepOf = (label: string, odds: Outcome): LadderSlide['steps'][number] => ({
  label,
  detail: `${count(odds.players)} players`,
  percentage: (odds.through / odds.players) * 100,
  figure: chanceOf(odds),
})

/** Never a flat 0% or 100% of people who were not all in, or all out. */
function chanceOf({ through, players }: Outcome): string {
  const percentage = (through / players) * 100
  if (through > 0 && percentage < 1) return 'under 1%'
  if (through < players && percentage >= 99.5) return '99%'
  return `${Math.round(percentage)}%`
}

const withTwoLosses = (records: RecordOdds[]) => finishing(records, USUAL_ROUNDS - 2, 2, 0)
const withDrawInstead = (records: RecordOdds[]) => finishing(records, USUAL_ROUNDS - 2, 1, 1)

function finishing(records: RecordOdds[], wins: number, losses: number, draws: number) {
  const found = records.find(
    (record) =>
      record.rounds === USUAL_ROUNDS &&
      record.wins === wins &&
      record.losses === losses &&
      record.draws === draws
  )
  return found && found.players >= FEWEST_PLAYERS ? found : null
}

const endedIn = (first: FirstRoundOdds[], result: MatchResult) =>
  first.find((odds) => odds.result === result)

/** "4-1-1", and "4-2" without the draws nobody had. */
const nameOf = ({ wins, losses, draws }: RecordOdds) =>
  [wins, losses, ...(draws > 0 ? [draws] : [])].join('-')

const pointsOf = ({ wins, draws }: RecordOdds) => wins * 3 + draws

const factKey = (key: string) => `odds:${key}`

const FIRST_RESULTS: { result: MatchResult; label: string }[] = [
  { result: 'win', label: 'Won it' },
  { result: 'draw', label: 'Drew it' },
  { result: 'loss', label: 'Lost it' },
]

const SAMPLE = 'Premier events with a top 8, the last twelve months'
/** What nearly every event with a top 8 plays. */
const ROUNDS = [5, 6, 7]
/** The commonest of them. */
const USUAL_ROUNDS = 6
const STEPS = 6
const FEWEST_STEPS = 4
const FEWEST_PLAYERS = 100
const FEWEST_CHAMPIONS = 50
