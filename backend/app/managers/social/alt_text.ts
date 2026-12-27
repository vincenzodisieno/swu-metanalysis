import type { Decklist, Figure, ListedCard, SocialDeck, SocialSlide } from '#constants/social'

/** What a picture says, for whoever cannot see it: Instagram reads it out loud. */
export function altTextOf(slide: SocialSlide): string {
  const text = sentencesOf(slide).filter(Boolean).join('. ')
  return text.length <= LONGEST ? text : `${text.slice(0, LONGEST - 1)}…`
}

function sentencesOf(slide: SocialSlide): string[] {
  switch (slide.kind) {
    case 'bars':
      return [slide.title, slide.note, ...slide.bars.map((bar) => `${named(bar)}: ${bar.figure}`)]
    case 'strips':
      return [slide.title, slide.note, ...slide.strips.map(named)]
    case 'rows':
      return [
        slide.title,
        slide.note,
        ...slide.rows.map((row) => `${named(row)}: ${labelled(row.figures, slide.columns)}`),
      ]
    case 'cards':
      return [
        slide.title,
        slide.note,
        ...slide.cards.map(({ name, figure }) => `${name}: ${figure}`),
      ]
    case 'choices':
      return [
        slide.title,
        slide.note,
        ...slide.choices.map(
          ({ name, detail, figure }) => `${name}, ${detail.toLowerCase()}: ${written(figure)}`
        ),
      ]
    case 'journey':
      return [
        slide.title,
        slide.note,
        ...slide.matches.map(
          ({ round, opponent, detail, result, score }) =>
            `${round}, ${result} against ${opponent}, ${detail}${score ? `: ${score}` : ''}`
        ),
      ]
    case 'ladder':
      return [
        slide.title,
        slide.note,
        ...slide.steps.map(({ label, detail, figure }) => `${label}, ${detail}: ${figure}`),
      ]
    case 'number':
    case 'story-number':
      return [slide.title, `${slide.value} ${slide.text}`, slide.note]
    case 'tally':
      return [slide.title, slide.note, ...slide.figures.map(written)]
    case 'sides':
      return [
        slide.title,
        slide.note,
        ...slide.sides.map(({ name, figures }) => `${name}: ${labelled(figures, slide.labels)}`),
      ]
    case 'agenda':
      return [
        slide.title,
        slide.note,
        ...slide.days.flatMap(({ name, events }) => [
          `${name}: ${events.map(({ place }) => place).join('; ')}`,
        ]),
      ]
    case 'winner':
      return [`${slide.player} ${slide.feat}`, deckOf(slide.deck), ...slide.figures.map(written)]
    case 'list':
      return [`${slide.player} ${slide.feat}`, ...cardsOf(slide)]
    case 'story-champion':
      return [`${slide.player} ${slide.feat}`, ...slide.figures.map(written), ...cardsOf(slide)]
    case 'versus':
    case 'story-duel':
      return [
        `${deckOf(slide.decks[0])} wins ${slide.rates[0]} against ${deckOf(slide.decks[1])}`,
        slide.note,
      ]
    case 'spotlight':
      return [slide.headline, deckOf(slide.deck), ...slide.figures.map(written)]
    case 'story-weekend':
      return [`${slide.title} ${slide.days} ${slide.month}`]
    case 'story-card':
      return [slide.title, `${slide.name}: ${written(slide.figure)}`, slide.note]
    case 'story-fact':
      return [slide.title, `${slide.value} ${slide.text}`, slide.note]
    case 'closing':
      return [slide.title, slide.text]
  }
}

const named = ({ name, detail }: { name: string; detail: string | null }) =>
  detail ? `${name}, ${detail}` : name

const written = ({ value, label }: Figure) => `${value} ${label}`

const labelled = (figures: string[], labels: string[]) =>
  figures.map((figure, index) => `${figure} ${labels[index]}`).join(', ')

const deckOf = ({ leader, base }: SocialDeck) => [leader, base].filter(Boolean).join(', ')

function cardsOf({ deck, main, side }: Decklist): string[] {
  const inWords = (cards: ListedCard[]) =>
    cards.map(({ quantity, name }) => `${quantity} ${name}`).join(', ')
  return [
    deckOf(deck),
    main.length > 0 ? `Main deck: ${inWords(main)}` : '',
    side.length > 0 ? `Sideboard: ${inWords(side)}` : '',
  ]
}

/** What Instagram takes for one picture. */
const LONGEST = 1_000
