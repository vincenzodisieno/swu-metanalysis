import type { DeckScore, DeckTrend } from '#managers/meta_manager'
import { PILLAR_INCLUSION, evaluateCards, type SuggestedCard } from '#managers/deck_suggestion'
import type SocialSources from '#managers/social/sources'
import { featOf, type CountryDeck, type ToldMatchup } from '#managers/social/sources'
import {
  BARS,
  FEWEST_COVERED,
  ROWS,
  captionOf,
  closed,
  count,
  deckName,
  deckRow,
  evenly,
  faceKey,
  fieldShare,
  inTurn,
  listedName,
  percent,
  points,
  shortName,
  socialDeck,
  weekKey,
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
    const winning = scores
      .filter((deck) => deck.band === 'above')
      .sort((a, b) => b.metaWinPercentage - a.metaWinPercentage)
    const note = `Premier, ${era}, the latest weeks counting most`

    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: inTurn(day, [
          'What everybody is playing',
          'Who you will sit across from',
          'The field, today',
        ]),
        note,
        bars: scores.slice(0, BARS).map((deck) => ({
          deck: socialDeck(deck, art),
          value: deck.metaRelevance,
          figure: fieldShare(deck),
          name: shortName(deck.leader),
          detail: deck.base,
        })),
      },
      {
        kind: 'rows',
        title: 'The ones you will meet, and how they do',
        note,
        columns: ['of the field', 'wins'],
        rows: scores
          .slice(0, ROWS)
          .map((deck) => deckRow(deck, [fieldShare(deck), percent(deck.metaWinPercentage)], art)),
      },
    ]
    if (winning.length >= FEWEST_COVERED) {
      slides.push({
        kind: 'rows',
        title: 'Who really beats the field',
        note: 'Above 50% even at the low end of the margin of error',
        columns: ['matches', 'wins'],
        rows: winning
          .slice(0, ROWS)
          .map((deck) =>
            deckRow(deck, [count(deck.totalMatches), percent(deck.metaWinPercentage)], art)
          ),
      })
    }

    return {
      kind: 'meta',
      slides: closed(slides, 'meta'),
      caption: captionOf('meta', {
        ...inTurn(day, [
          {
            opening: `The Premier meta right now, from ${count(decks)} tournament decks of ${era}. Is your list ready for it?`,
            italian:
              'Il meta di oggi in numeri. La tua lista va bene? Controllala sul sito, link in bio.',
          },
          {
            opening: `Sit down at a Premier table this week and one of these is likely in front of you. ${count(decks)} decks of ${era}, the latest weeks counting most.`,
            italian:
              'Se questa settimana ti siedi a un tavolo, è facile trovarti davanti uno di questi.',
          },
          {
            opening: `Five decks to have an answer for. They are what ${era} looks like today, not what it looked like when it came out.`,
            italian:
              'Cinque mazzi a cui serve una risposta: è il meta di adesso, non quello di inizio set.',
          },
        ]),
        lines: scores
          .slice(0, BARS)
          .map((deck) => `${deckName(deck)}: ${fieldShare(deck)} of the field`),
      }),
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
        title: inTurn(day, [
          'Who is on the rise',
          'The movers of the week',
          'People are picking these up',
        ]),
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
      caption: captionOf('movers', {
        ...inTurn(day, [
          {
            opening: `${deckName(first)} went from ${percent(first.before)} to ${percent(first.now)} of the field in one week. These are the decks people are picking up, and the ones they are leaving.`,
            italian: 'Chi sale e chi scende da un weekend all’altro. Il tuo mazzo da che parte va?',
          },
          {
            opening: `One weekend later the field has moved. Most of all towards ${deckName(first)}, from ${percent(first.before)} to ${percent(first.now)}.`,
            italian: 'In una settimana il campo si è mosso: ecco verso dove.',
          },
          {
            opening: `Every weekend some people change deck. Last time they went to ${deckName(first)}: ${percent(first.now)} of the field, it was ${percent(first.before)}. Did you switch too?`,
            italian: 'Ogni weekend qualcuno cambia mazzo. Lo hai cambiato anche tu?',
          },
        ]),
        lines: [...rising.slice(0, BARS), ...falling.slice(0, BARS)].map(
          (move) => `${deckName(move)}: ${percent(move.before)} → ${percent(move.now)}`
        ),
      }),
      subjects: [],
    }
  }

  /** One of the most played decks from the inside: what every list has, and what wins in it. */
  async cards(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const popular = scores.slice(0, POPULAR)
    for (const subject of popular) {
      if (told.has(cardsKey(subject)) || told.has(faceKey(subject.leader))) continue
      const report = await this.sources.meta.getDeckCards(subject.leader, subject.base, filters)
      const post = await this.insideOf(subject, evaluateCards(report).main, era, day)
      if (post) return post
    }
    return null
  }

  private async insideOf(
    subject: DeckScore,
    cards: SuggestedCard[],
    era: string,
    day: IsoDate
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
        headline: inTurn(day, ['Build it better.', 'Open the deck box.', 'What makes it win?']),
        figures: [
          { value: count(subject.entries), label: 'lists read' },
          { value: fieldShare(subject), label: 'of the decks' },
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
      caption: captionOf('cards', {
        ...inTurn(day, [
          {
            opening: `Playing ${deckName(subject)}? These cards are in the lists that win more. Which ones are in yours?`,
            italian:
              'Le carte che nelle liste vincenti fanno la differenza. Quali hai già nella tua?',
          },
          {
            opening: `${count(subject.entries)} lists of ${deckName(subject)}, side by side. Some cards are in all of them. Others are only in the ones that win.`,
            italian:
              'Tutte le liste dello stesso mazzo a confronto: cosa hanno in comune, e cosa hanno quelle che vincono.',
          },
          {
            opening: `Two people bring ${deckName(subject)} and one of them wins more. This is what their lists do not share.`,
            italian: 'Stesso mazzo, risultati diversi: ecco le carte che cambiano.',
          },
        ]),
        lines: performers.map(
          (card) => `${listedName(card.name)}: ${points(card.edge!)} points with it`
        ),
      }),
      subjects: [cardsKey(subject)],
    }
  }

  /** One deck of the most played, against the others: who beats it and who it beats. */
  async matchups(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const popular = scores.slice(0, POPULAR)
    for (const subject of popular) {
      if (told.has(matchupKey(subject)) || told.has(faceKey(subject.leader))) continue
      const post = await this.matchupsOf(subject, filters, era, day)
      if (post) return post
    }
    return null
  }

  private async matchupsOf(
    subject: DeckScore,
    filters: ListFilter[],
    era: string,
    day: IsoDate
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
        note: `Games won over ${nemesis.matches} matches in Premier, ${era}`,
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
      caption: captionOf('matchups', {
        ...inTurn(day, [
          {
            opening: `${deckName(subject)} is ${fieldShare(subject)} of the field. This is who beats it.`,
            italian: 'Tutti gli scontri, mazzo contro mazzo, sono sul sito: link in bio.',
          },
          {
            opening: `Tired of losing to ${deckName(subject)}? These decks are not.`,
            italian: `Stanco di perdere contro ${name}? Questi mazzi no.`,
          },
          {
            opening: `Everybody has a bad matchup, ${deckName(subject)} too. Here are the ones it would rather not see.`,
            italian: 'Ogni mazzo ha chi lo mette in difficoltà. Il tuo chi teme?',
          },
        ]),
        lines: lost
          .slice(0, MATCHUPS)
          .map(seenFromTheOther)
          .map(
            (matchup) =>
              `${deckName(matchup)}: wins ${percent(matchup.winPercentage)} of the games, ${matchup.matches} matches`
          ),
      }),
      subjects: [matchupKey(subject)],
    }
  }

  /** What each country plays more than the others do. It changes slowly, so it rests a week. */
  async countries(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    if (told.has(weekKey('countries', previousWeek(day)))) return null

    const { era, filters } = await this.sources.scopeOn(day)
    const countries = await this.sources.decksByCountry(filters)
    if (countries.length < FEWEST_COVERED) return null

    const shown = countries.slice(0, COUNTRIES)
    const slides: FeedSlide[] = [
      {
        kind: 'bars',
        title: inTurn(day, [
          'Every country has its deck',
          'Same game, different tables',
          'Tell me where you play',
        ]),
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
      caption: captionOf('countries', {
        ...inTurn(day, [
          {
            opening:
              'The same game, and every country has its own deck. Is yours what you see at your local store?',
            italian:
              'Ogni paese ha un mazzo che gioca più degli altri. Nel tuo negozio cosa si vede?',
          },
          {
            opening: `Travelling to a tournament? In ${shown[0].country} they bring ${deckName(shown[0].deck)} far more than elsewhere, and they are not the only ones with a habit.`,
            italian: 'Vai a giocare all’estero? Ogni paese ha le sue abitudini: eccole.',
          },
          {
            opening:
              'What is normal at your store may be rare one border away. This is what each country plays more than all the others.',
            italian: 'Quello che da te è normale, oltre confine può essere raro.',
          },
        ]),
        lines: shown.map(
          ({ country, deck, share, elsewhere }) =>
            `${country}: ${deckName(deck)}, ${percent(share)} of the decks, ${percent(elsewhere)} elsewhere`
        ),
      }),
      subjects: [],
    }
  }

  /** A deck that wins more than it is played, with the list that did best with it. */
  async spotlight(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const subject = sleepersOf(scores).find(
      (deck) => !told.has(spotlightKey(deck)) && !told.has(faceKey(deck.leader))
    )
    if (!subject) return null

    const art = await this.sources.leaderArt()
    const best = await this.sources.bestListOf(subject, filters)
    const met = await this.sources.toldMatchups(subject, filters)
    const won = met.filter((matchup) => matchup.winPercentage > 50)

    const slides: FeedSlide[] = [
      {
        kind: 'spotlight',
        deck: socialDeck(subject, art),
        headline: inTurn(day, [
          'Few people play it. It wins.',
          'Better than people think.',
          'Nobody prepares for it.',
        ]),
        figures: [
          { value: percent(subject.metaWinPercentage), label: 'against the field' },
          { value: fieldShare(subject), label: 'of the decks' },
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
      caption: captionOf('spotlight', {
        ...inTurn(day, [
          {
            opening: `${deckName(subject)} is only ${fieldShare(subject)} of the field and wins ${percent(subject.metaWinPercentage)} against it. Would you bring it?`,
            italian: 'Lo giocano in pochi e vince. Lo porteresti al prossimo torneo?',
          },
          {
            opening: `When did you last test against ${deckName(subject)}? Hardly anybody does, and it wins ${percent(subject.metaWinPercentage)} against the field.`,
            italian: 'Da quanto non provi una partita contro questo mazzo? Forse è il momento.',
          },
          {
            opening: `${count(subject.totalMatches)} matches say that ${deckName(subject)} is better than its numbers at the tables: ${fieldShare(subject)} of the field, ${percent(subject.metaWinPercentage)} against it.`,
            italian: 'Al tavolo si vede poco, ma i risultati ci sono. Ecco la lista.',
          },
        ]),
        lines:
          best && list
            ? [`${best.player} ${featOf(best)} with this list:`, ...writtenOut(list)]
            : [],
      }),
      subjects: [spotlightKey(subject)],
    }
  }
}

/** The decks people meet the least that surely win more than they lose, the surest first. */
export const sleepersOf = (scores: DeckScore[]): DeckScore[] =>
  scores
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

export function matchupRows(
  title: string,
  matchups: ToldMatchup[],
  art: Map<string, string>,
  era: string
): RowsSlide {
  return {
    kind: 'rows',
    title,
    note: `Games as they were played, Premier, ${era}`,
    columns: ['matches', 'games won'],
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
export const seenFromTheOther = (matchup: ToldMatchup): ToldMatchup => ({
  ...matchup,
  winPercentage: 100 - matchup.winPercentage,
})

const cardsKey = (deck: DeckScore) => `cards:${deck.label}`
const matchupKey = (deck: DeckScore) => `matchups:${deck.label}`
const spotlightKey = (deck: DeckScore) => `spotlight:${deck.label}`

/** Far enough down that a month of posts does not run out of decks. */
const POPULAR = 16
const MATCHUPS = 6
const CARDS = 6
const COUNTRIES = 12
/** A set that opened yesterday has no metagame to describe. */
const FEWEST_DECKS = 100
/** Below these a deck did not move: a few friends stayed at home. */
const DECKS_TO_MOVE = 12
const POINTS_TO_MOVE = 0.8
