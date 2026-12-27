import type { DeckMatchup, DeckScore, DeckTrend } from '#managers/meta_manager'
import { PILLAR_INCLUSION, evaluateCards, type SuggestedCard } from '#managers/deck_suggestion'
import type SocialSources from '#managers/social/sources'
import { featOf, type CountryDeck } from '#managers/social/sources'
import {
  BARS,
  FEWEST_COVERED,
  ROWS,
  byShare,
  captionOf,
  closed,
  count,
  deckName,
  evenly,
  listedName,
  percent,
  points,
  shortName,
  socialDeck,
  toneOf,
  type Composed,
} from '#managers/social/words'
import { compareCards, inGroups } from '#constants/deck_groups'
import {
  DECK_GROUP_NAMES,
  type FeedSlide,
  type ListedCard,
  type ListSlide,
  type RowsSlide,
} from '#constants/social'
import type { ListFilter } from '#constants/list_query'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import { previousWeek, weekEnd, type IsoDate } from '#constants/weeks'

/** The posts about decks: what is played, what wins, and what is in it. */
export default class MetaPosts {
  constructor(private sources: SocialSources) {}

  /** The current set in Premier, which is what the site opens on. */
  async meta(day: IsoDate): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const decks = scores.reduce((sum, deck) => sum + deck.entries, 0)
    if (decks < FEWEST_DECKS) return null

    const art = await this.sources.leaderArt()
    const mostPlayed = byShare(scores)
    const winning = mostPlayed
      .filter((deck) => deck.band === 'above')
      .sort((a, b) => b.metaWinPercentage - a.metaWinPercentage)
    const note = `${count(decks)} decks in Premier, ${era}`

    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: 'What everybody is playing',
        note,
        bars: mostPlayed.slice(0, BARS).map((deck) => ({
          deck: socialDeck(deck, art),
          value: deck.metaPercentage,
          figure: percent(deck.metaPercentage),
          name: shortName(deck.leader),
          detail: deck.base,
        })),
      },
      {
        kind: 'rows',
        title: 'The most played, and how they do',
        note,
        columns: ['of the field', 'wins'],
        rows: mostPlayed.slice(0, ROWS).map((deck) => ({
          deck: socialDeck(deck, art),
          name: shortName(deck.leader),
          detail: deck.base,
          figures: [percent(deck.metaPercentage), percent(deck.metaWinPercentage)],
          tone: toneOf(deck),
        })),
      },
    ]
    if (winning.length >= FEWEST_COVERED) {
      slides.push({
        kind: 'rows',
        title: 'Who really beats the field',
        note: 'Above 50% even at the low end of the margin of error',
        columns: ['matches', 'wins'],
        rows: winning.slice(0, ROWS).map((deck) => ({
          deck: socialDeck(deck, art),
          name: shortName(deck.leader),
          detail: deck.base,
          figures: [count(deck.totalMatches), percent(deck.metaWinPercentage)],
          tone: toneOf(deck),
        })),
      })
    }

    return {
      kind: 'meta',
      slides: closed(slides, 'meta'),
      caption: captionOf(
        `The Premier meta right now, from ${count(decks)} tournament decks of ${era}. Is your list ready for it?`,
        mostPlayed
          .slice(0, BARS)
          .map((deck) => `${deckName(deck)}: ${percent(deck.metaPercentage)} of the field`),
        'Il meta di oggi in numeri. La tua lista va bene? Controllala sul sito, link in bio.'
      ),
      subjects: [],
    }
  }

  /** Last weekend against the one before: whose share of the decks went up, and whose down. */
  async movers(day: IsoDate): Promise<Composed | null> {
    const last = previousWeek(day)
    const before = previousWeek(last)
    const trend = await this.sources.meta.getDeckTrend([
      { field: 'format', operator: 'eq', value: DEFAULT_FORMAT },
      { field: 'date', operator: 'between', value: [before, weekEnd(last)] },
    ])
    const moves = trend.decks
      .map((deck) => moveOf(deck, before, last))
      .filter((move) => move.decks >= DECKS_TO_MOVE && Math.abs(move.change) >= POINTS_TO_MOVE)
      .sort((a, b) => b.change - a.change)
    const rising = moves.filter((move) => move.change > 0)
    const falling = moves.filter((move) => move.change < 0).reverse()
    if (rising.length < FEWEST_COVERED) return null

    const art = await this.sources.leaderArt()
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: 'Who is on the rise',
        note: 'Points of the field gained in a week, Premier',
        bars: rising.slice(0, BARS).map((move) => ({
          deck: socialDeck(move, art),
          value: move.change,
          figure: points(move.change),
          name: shortName(move.leader),
          detail: move.base,
        })),
      },
      moveRows('Going up', rising, art),
    ]
    if (falling.length >= FEWEST_COVERED) slides.push(moveRows('Going down', falling, art))

    const [first] = rising
    return {
      kind: 'movers',
      slides: closed(slides, 'movers'),
      caption: captionOf(
        `${deckName(first)} went from ${percent(first.before)} to ${percent(first.now)} of the field in one week. These are the decks people are picking up, and the ones they are leaving.`,
        [...rising.slice(0, BARS), ...falling.slice(0, BARS)].map(
          (move) => `${deckName(move)}: ${percent(move.before)} → ${percent(move.now)}`
        ),
        'Chi sale e chi scende da un weekend all’altro. Il tuo mazzo da che parte va?'
      ),
      subjects: [],
    }
  }

  /** One of the most played decks from the inside: what every list has, and what wins in it. */
  async cards(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const popular = byShare(await this.sources.meta.getDeckScores(filters)).slice(0, POPULAR)
    for (const subject of popular) {
      if (told.has(cardsKey(subject))) continue
      const report = await this.sources.meta.getDeckCards(subject.leader, subject.base, filters)
      const post = await this.insideOf(subject, evaluateCards(report).main, era)
      if (post) return post
    }
    return null
  }

  private async insideOf(
    subject: DeckScore,
    cards: SuggestedCard[],
    era: string
  ): Promise<Composed | null> {
    const pillars = cards
      .filter((card) => card.inclusion >= PILLAR_INCLUSION)
      .sort((a, b) => b.inclusion - a.inclusion)
      .slice(0, CARDS)
    // Only what holds once the size of the sample is taken off: the rest is a coin toss.
    const performers = cards
      .filter((card) => card.inclusion < PILLAR_INCLUSION && (card.assured ?? 0) > 0)
      .sort((a, b) => b.assured! - a.assured!)
      .slice(0, CARDS)
    if (pillars.length < FEWEST_COVERED || performers.length < FEWEST_COVERED) return null

    const art = await this.sources.artByListedName(
      [...pillars, ...performers].map((card) => card.name)
    )
    const slides: FeedSlide[] = [
      {
        kind: 'spotlight',
        deck: socialDeck(subject, await this.sources.leaderArt()),
        headline: 'Build it better.',
        figures: [
          { value: count(subject.entries), label: 'lists read' },
          { value: percent(subject.metaPercentage), label: 'of the decks' },
          { value: percent(subject.metaWinPercentage), label: 'against the field' },
        ],
      },
      {
        kind: 'choices',
        title: `Cards that win in ${shortName(subject.leader)}`,
        note: `${subject.base}, lists with the card against lists without it`,
        choices: performers.map((card) => ({
          name: listedName(card.name),
          art: art.get(card.name) ?? '',
          detail: `In ${Math.round(card.inclusion)}% of the lists`,
          figure: { value: points(card.edge!), label: 'points of win rate' },
          isIn: true,
        })),
      },
      {
        kind: 'cards',
        title: 'What every list plays',
        note: `${deckName(subject)}, ${era}`,
        cards: pillars.map((card) => ({
          name: listedName(card.name),
          art: art.get(card.name) ?? '',
          figure: `${Math.round(card.inclusion)}% of lists`,
        })),
      },
    ]

    return {
      kind: 'cards',
      slides: closed(slides, 'cards'),
      caption: captionOf(
        `Playing ${deckName(subject)}? These cards are in the lists that win more. Which ones are in yours?`,
        performers.map((card) => `${listedName(card.name)}: ${points(card.edge!)} points with it`),
        'Le carte che nelle liste vincenti fanno la differenza. Quali hai già nella tua?'
      ),
      subjects: [cardsKey(subject)],
    }
  }

  /** One deck of the most played, against the others: who beats it and who it beats. */
  async matchups(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const popular = byShare(await this.sources.meta.getDeckScores(filters)).slice(0, POPULAR)
    for (const subject of popular) {
      if (told.has(matchupKey(subject))) continue
      const post = await this.matchupsOf(subject, filters, era)
      if (post) return post
    }
    return null
  }

  private async matchupsOf(
    subject: DeckScore,
    filters: ListFilter[],
    era: string
  ): Promise<Composed | null> {
    const met = await this.sources.toldMatchups(subject, filters)
    const lost = met.filter((matchup) => matchup.winPercentage < 50).reverse()
    const won = met.filter((matchup) => matchup.winPercentage > 50)
    if (lost.length === 0 || Math.max(lost.length, won.length) < FEWEST_COVERED) return null

    const art = await this.sources.leaderArt()
    const nemesis = lost[0]
    const rate = Math.round(nemesis.winPercentage)
    const name = shortName(subject.leader)
    const slides: FeedSlide[] = [
      {
        kind: 'versus',
        decks: [socialDeck(nemesis, art), socialDeck(subject, art)],
        rates: [`${100 - rate}%`, `${rate}%`],
        note: `${nemesis.matches} matches in Premier, ${era}`,
      },
    ]
    if (lost.length >= FEWEST_COVERED) {
      slides.push(matchupRows(`Who beats ${name}`, lost.map(seenFromTheOther), art, era))
    }
    if (won.length >= FEWEST_COVERED) {
      slides.push(matchupRows(`Who ${name} beats`, won, art, era))
    }

    return {
      kind: 'matchups',
      slides: closed(slides, 'matchups'),
      caption: captionOf(
        `${deckName(subject)} is ${percent(subject.metaPercentage)} of the field. This is who beats it.`,
        lost
          .slice(0, MATCHUPS)
          .map(seenFromTheOther)
          .map(
            (matchup) =>
              `${deckName(matchup)}: wins ${percent(matchup.winPercentage)} of ${matchup.matches} matches`
          ),
        'Tutti gli scontri, mazzo contro mazzo, sono sul sito: link in bio.'
      ),
      subjects: [matchupKey(subject)],
    }
  }

  /** What each country plays more than the others do. */
  async countries(day: IsoDate): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const countries = await this.sources.decksByCountry(filters)
    if (countries.length < FEWEST_COVERED) return null

    const shown = countries.slice(0, COUNTRIES)
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: 'Every country has its deck',
        note: `Points of the field above everywhere else, Premier, ${era}`,
        bars: widestGaps(shown).map((row) => ({
          deck: row.deck,
          value: gapOf(row),
          figure: points(gapOf(row)),
          name: row.country,
          // The base is on the next pictures: a bar has two lines for its name.
          detail: shortName(row.deck.leader ?? ''),
        })),
      },
      ...countryRows(shown, `Share of the decks, Premier, ${era}`),
    ]

    return {
      kind: 'countries',
      slides: closed(slides, 'countries'),
      caption: captionOf(
        'The same game, and every country has its own deck. Is yours what you see at your local store?',
        shown.map(
          ({ country, deck, share, elsewhere }) =>
            `${country}: ${deckName(deck)}, ${percent(share)} of the decks, ${percent(elsewhere)} elsewhere`
        ),
        'Ogni paese ha un mazzo che gioca più degli altri. Nel tuo negozio cosa si vede?'
      ),
      subjects: [],
    }
  }

  /** A deck that wins more than it is played, with the list that did best with it. */
  async spotlight(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const subject = sleepersOf(scores).find((deck) => !told.has(spotlightKey(deck)))
    if (!subject) return null

    const art = await this.sources.leaderArt()
    const best = await this.sources.bestListOf(subject, filters)
    const met = await this.sources.toldMatchups(subject, filters)
    const won = met.filter((matchup) => matchup.winPercentage > 50)

    const slides: FeedSlide[] = [
      {
        kind: 'spotlight',
        deck: socialDeck(subject, art),
        headline: 'Few people play it. It wins.',
        figures: [
          { value: percent(subject.metaWinPercentage), label: 'against the field' },
          { value: percent(subject.metaPercentage), label: 'of the decks' },
          { value: count(subject.totalMatches), label: 'matches' },
        ],
      },
    ]
    const list = best && (await this.sources.listOf(best, day))
    if (best && list) {
      slides.push(list)
      const choices = await this.sources.choicesOf(best, day)
      if (choices) slides.push(choices)
    }
    if (won.length >= FEWEST_COVERED) {
      slides.push(matchupRows(`Who ${shortName(subject.leader)} beats`, won, art, era))
    }

    return {
      kind: 'spotlight',
      slides: closed(slides, 'spotlight'),
      caption: captionOf(
        `${deckName(subject)} is only ${percent(subject.metaPercentage)} of the field and wins ${percent(subject.metaWinPercentage)} against it. Would you bring it?`,
        best && list ? [`${best.player} ${featOf(best)} with this list:`, ...writtenOut(list)] : [],
        'Lo giocano in pochi e vince. Lo porteresti al prossimo torneo?'
      ),
      subjects: [spotlightKey(subject)],
    }
  }
}

/** The decks outside the most played that surely win more than they lose, the surest first. */
export const sleepersOf = (scores: DeckScore[]): DeckScore[] =>
  byShare(scores)
    .slice(BARS)
    .filter((deck) => deck.band === 'above')
    .sort((a, b) => b.metaWinInterval[0] - a.metaWinInterval[0])

/** The list in words and in the order of its picture, so that it can be copied from the caption. */
function writtenOut({ main, side }: ListSlide): string[] {
  const linesOf = (cards: ListedCard[]) => cards.map((card) => `${card.quantity} ${card.name}`)
  const lines: string[] = []
  for (const { group, cards } of inGroups(main)) {
    lines.push(`${DECK_GROUP_NAMES[group]}:`, ...linesOf(cards))
  }
  if (side.length > 0) lines.push('Sideboard:', ...linesOf([...side].sort(compareCards)))
  return lines
}

type Move = Pick<DeckTrend, 'leader' | 'base' | 'aspect'> & {
  before: number
  now: number
  change: number
  /** Over the two weekends together. */
  decks: number
}

function moveOf(deck: DeckTrend, before: IsoDate, last: IsoDate): Move {
  const earlier = deck.points.find((point) => point.bucket === before)
  const later = deck.points.find((point) => point.bucket === last)
  const was = earlier?.metaPercentage ?? 0
  const now = later?.metaPercentage ?? 0
  return {
    leader: deck.leader,
    base: deck.base,
    aspect: deck.aspect,
    before: was,
    now,
    change: now - was,
    decks: (earlier?.decks ?? 0) + (later?.decks ?? 0),
  }
}

const moveRows = (title: string, moves: Move[], art: Map<string, string>): RowsSlide => ({
  kind: 'rows',
  title,
  note: 'Share of the decks at the weekend’s Premier events',
  columns: ['before', 'now'],
  rows: moves.slice(0, ROWS).map((move) => ({
    deck: socialDeck(move, art),
    name: shortName(move.leader),
    detail: move.base,
    figures: [percent(move.before), percent(move.now)],
    tone: null,
  })),
})

const gapOf = ({ share, elsewhere }: CountryDeck) => share - elsewhere

/** The widest first, each leader once: a cover of four Mace Windu says one thing four times. */
function widestGaps(countries: CountryDeck[]): CountryDeck[] {
  const leaders = new Set<string | null>()
  const widest: CountryDeck[] = []
  for (const row of [...countries].sort((a, b) => gapOf(b) - gapOf(a))) {
    if (leaders.has(row.deck.leader)) continue
    leaders.add(row.deck.leader)
    widest.push(row)
  }
  return widest.slice(0, BARS)
}

const countryRows = (countries: CountryDeck[], note: string): RowsSlide[] =>
  evenly(countries, ROWS).map((page) => ({
    kind: 'rows',
    title: 'Country by country',
    note,
    columns: ['here', 'elsewhere'],
    rows: page.map((row) => ({
      deck: row.deck,
      name: row.country,
      detail: deckName(row.deck),
      figures: [percent(row.share), percent(row.elsewhere)],
      tone: null,
    })),
  }))

function matchupRows(
  title: string,
  matchups: DeckMatchup[],
  art: Map<string, string>,
  era: string
): RowsSlide {
  return {
    kind: 'rows',
    title,
    note: `Matches as they were played, Premier, ${era}`,
    columns: ['matches', 'wins'],
    rows: matchups.slice(0, MATCHUPS).map((matchup) => ({
      deck: socialDeck(matchup, art),
      name: shortName(matchup.leader),
      detail: matchup.base,
      figures: [count(matchup.matches), percent(matchup.winPercentage)],
      tone: null,
    })),
  }
}

/** Under "who beats it" the rate a reader expects is the opponent's. */
const seenFromTheOther = (matchup: DeckMatchup): DeckMatchup => ({
  ...matchup,
  winPercentage: 100 - matchup.winPercentage,
})

const cardsKey = (deck: DeckScore) => `cards:${deck.label}`
const matchupKey = (deck: DeckScore) => `matchups:${deck.label}`
const spotlightKey = (deck: DeckScore) => `spotlight:${deck.label}`

const POPULAR = 8
const MATCHUPS = 6
const CARDS = 6
const COUNTRIES = 12
/** A set that opened yesterday has no metagame to describe. */
const FEWEST_DECKS = 100
/** Below these a deck did not move: a few friends stayed at home. */
const DECKS_TO_MOVE = 12
const POINTS_TO_MOVE = 0.8
