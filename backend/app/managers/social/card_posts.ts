import Card from '#models/card'
import type { DeckScore } from '#managers/meta_manager'
import type SocialSources from '#managers/social/sources'
import {
  FROM_ENTRIES,
  PLAYERS_WORTH_TELLING,
  SHARED_CARDS,
  featOf,
  type Finisher,
  type Tech,
} from '#managers/social/sources'
import { townOf } from '#managers/social/event_posts'
import {
  FEWEST_COVERED,
  ROWS,
  captionOf,
  closed,
  count,
  daysAfter,
  deckName,
  fieldShare,
  inTurn,
  listPrice,
  listedName,
  ordinal,
  percent,
  shortName,
  socialDeck,
  storyOf,
  wholePercent,
  type Composed,
} from '#managers/social/words'
import { tournamentScope } from '#managers/sql_scope'
import transactionService from '#services/transaction_service'
import type { ListFilter } from '#constants/list_query'
import { POSTS_MARKET, type CardsSlide, type FeedSlide } from '#constants/social'
import { MAX_COPIES, SET_IN_ORDER } from '#constants/star_wars'
import { previousWeek, weekEnd, type IsoDate } from '#constants/weeks'

type Surprise = Tech & { finisher: Finisher }
type Priced = { finisher: Finisher; price: number }
/** A card, and the share of the lists that play it, in percent. */
type PlayedCard = { id: number; name: string; art: string; artist: string | null; share: number }

/** The posts about cards: the ones nobody expected, what they cost and who drew them. */
export default class CardPosts {
  constructor(private sources: SocialSources) {}

  /** What last weekend's best lists played and hardly any other list of the same deck does. */
  async techs(day: IsoDate): Promise<Composed | null> {
    const surprises = await this.surprisesOf(day)
    if (surprises.length < FEWEST_COVERED) return null

    const slides: FeedSlide[] = [
      {
        kind: 'cards',
        title: inTurn(day, [
          'Cards nobody saw coming',
          'Who plays that?',
          'The secret ingredients',
        ]),
        note: 'Last weekend’s best lists, and how many others play them',
        cards: surprises.map(({ name, art, playedBy }) => ({
          name,
          art,
          figure: playedBy === 0 ? 'Nobody else' : `${Math.round(playedBy)}% play it`,
        })),
      },
      {
        kind: 'choices',
        title: 'Who had the idea',
        note: 'Against the other lists of the same deck',
        choices: surprises.map(({ name, art, quantity, playedBy, finisher }) => ({
          name,
          art,
          detail: `${finisher.player} played ${quantity}, ${ordinal(finisher.rank)} in ${townOf(finisher)}`,
          figure: { value: `${Math.round(playedBy)}%`, label: 'of the others play it' },
          isIn: true,
        })),
      },
      await this.sources.listOf(surprises[0].finisher, day),
    ]
    return {
      kind: 'techs',
      slides: closed(slides, 'techs'),
      caption: captionOf('techs', {
        opening: inTurn(day, [
          'Hardly anybody plays these cards in these decks. Last weekend they did, and it worked. Which one are you stealing?',
          'Your opponent reads your leader and thinks they know your list. Then one of these comes down. All of them were in a top 8 last weekend.',
          'Straight from last weekend’s best lists: cards that the other lists of the same deck leave in the binder.',
        ]),
        lines: surprises.map(
          ({ name, finisher }) =>
            `${name} · ${finisher.player}, ${deckName(finisher.deck)}, ${ordinal(finisher.rank)} of ${finisher.players}`
        ),
        italian:
          'Le carte che nessuno si aspettava, dalle liste migliori del weekend. Quale provi?',
      }),
      subjects: [],
    }
  }

  /** A card once, from the best finish it had. */
  private async surprisesOf(day: IsoDate): Promise<Surprise[]> {
    const byCard = new Map<string, Surprise>()
    const finishers = await this.lastTopEights(day)
    const bestFirst = finishers.sort((a, b) => a.rank - b.rank).slice(0, LISTS_SEARCHED)
    for (const finisher of bestFirst) {
      const card = await this.sources.techOf(finisher, day)
      if (card && !byCard.has(card.name)) byCard.set(card.name, { ...card, finisher })
      if (byCard.size === SHARED_CARDS) break
    }
    return [...byCard.values()]
  }

  /** The cheapest way into a top 8 last weekend, and the dearest. */
  async budget(day: IsoDate): Promise<Composed | null> {
    const lists = await this.pricedTopEights(day)
    if (lists.length < FEWEST_COVERED * 2) return null

    const [cheapest] = lists
    const dearest = [...lists].reverse()
    const slides: FeedSlide[] = [
      {
        kind: 'spotlight',
        deck: cheapest.finisher.deck,
        headline: inTurn(day, [
          `Top 8 for ${listPrice(cheapest.price)}.`,
          `${listPrice(cheapest.price)} was enough.`,
          `A top 8 list, ${listPrice(cheapest.price)}.`,
        ]),
        figures: [
          { value: listPrice(cheapest.price), label: 'the whole list' },
          { value: ordinal(cheapest.finisher.rank), label: `of ${cheapest.finisher.players}` },
          { value: listPrice(dearest[0].price), label: 'the dearest top 8' },
        ],
      },
      priceRows('The cheapest top 8s', lists),
      await this.sources.listOf(cheapest.finisher, day),
      priceRows('And the dearest', dearest),
    ]
    return {
      kind: 'budget',
      slides: closed(slides, 'budget'),
      caption: captionOf('budget', {
        opening: `${inTurn(day, ['You do not need the most expensive deck.', 'A good list does not have to be a dear one.', 'Before you buy anything else, look at this.'])} ${cheapest.finisher.player} ${featOf(cheapest.finisher)} with a list that costs ${listPrice(cheapest.price)}, leader, base and sideboard included.`,
        lines: lists
          .slice(0, ROWS)
          .map(
            ({ finisher, price }) =>
              `${listPrice(price)} · ${deckName(finisher.deck)}, ${finisher.player}`
          ),
        italian: 'Quanto costa davvero una top 8? Prezzi di Cardmarket, in euro.',
      }),
      subjects: [],
    }
  }

  /** The same in one picture, a deck at a time. */
  async cheap(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const lists = await this.pricedTopEights(day)
    const cheapest = lists
      .slice(0, Math.floor(lists.length / 2))
      .find(({ finisher }) => !told.has(cheapKey(finisher)))
    if (!cheapest) return null

    const { finisher, price } = cheapest
    return storyOf('cheap', cheapKey(finisher), {
      kind: 'story-fact',
      deck: finisher.deck,
      title: 'What does a top 8 cost?',
      value: listPrice(price),
      text: `${finisher.player} ${featOf(finisher)}`,
      note: `${deckName(finisher.deck)}, sideboard included. Cardmarket prices`,
    })
  }

  /**
   * Each list with what it cost that day, in plain printings, from the cheapest. A list with
   * a card nobody has priced is left out: it would look cheaper than it is.
   */
  private async pricedTopEights(day: IsoDate): Promise<Priced[]> {
    const finishers = await this.lastTopEights(day)
    const result = await transactionService.getTransaction().rawQuery(
      `with latest as (
         select distinct on (card_id) card_id, coalesce(market, low) as price
         from card_price_points
         where source = :source and variant = 'Standard'
           and coalesce(market, low) is not null
           and day between :since and :day
         order by card_id, day desc
       ), pieces as (
         select entry_id, card_id, quantity from deck_cards where entry_id = any(:entries)
         union all
         select id, leader_card_id, 1 from entries where id = any(:entries)
         union all
         select id, base_card_id, 1 from entries where id = any(:entries)
       )
       select pieces.entry_id as "entryId", sum(quantity * price)::float8 as price
       from pieces
       left join latest on latest.card_id = pieces.card_id
       group by pieces.entry_id
       having bool_and(price is not null)`,
      {
        source: POSTS_MARKET,
        since: daysAfter(day, -PRICES_LAST),
        day,
        entries: finishers.map((finisher) => finisher.entryId),
      }
    )
    const rows = result.rows as { entryId: number; price: number }[]
    const prices = new Map(rows.map((row) => [Number(row.entryId), row.price]))
    return finishers
      .filter((finisher) => prices.has(finisher.entryId))
      .map((finisher) => ({ finisher, price: prices.get(finisher.entryId)! }))
      .sort((a, b) => a.price - b.price)
  }

  private async lastTopEights(day: IsoDate): Promise<Finisher[]> {
    const week = previousWeek(day)
    const finishers = await this.sources.topEightsBetween(week, weekEnd(week))
    return finishers.filter(
      (finisher) => finisher.hasList && finisher.players >= PLAYERS_WORTH_TELLING
    )
  }

  /** What everybody keeps for the second game. */
  async sideboards(day: IsoDate): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const cards = await this.mostPlayed(filters, 'side')
    if (cards.length < SHARED_CARDS * 2) return null

    const pages = [cards.slice(0, SHARED_CARDS), cards.slice(SHARED_CARDS, SHARED_CARDS * 2)]
    const titles = ['What everybody sides in', 'And the next six']
    const slides = pages.map((page, index): CardsSlide => ({
      kind: 'cards',
      title: titles[index],
      note: `Share of the sideboards, Premier, ${era}`,
      cards: page.map(({ name, art, share }) => ({ name, art, figure: percent(share) })),
    }))
    return {
      kind: 'sideboards',
      slides: closed(slides, 'sideboards'),
      caption: captionOf('sideboards', {
        opening: `The second game starts here. ${cards[0].name} is in ${percent(cards[0].share)} of the sideboards of ${era}. How many of these are in yours?`,
        lines: cards
          .slice(0, SHARED_CARDS * 2)
          .map(({ name, share }) => `${name}: ${percent(share)}`),
        italian: 'Le carte che tutti tengono in sideboard. Quante ne hai nella tua?',
      }),
      subjects: [],
    }
  }

  /** The most played cards by the same hand. */
  async artist(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const byArtist = new Map<string, PlayedCard[]>()
    for (const card of await this.mostPlayed(filters, 'main')) {
      if (!card.artist || told.has(artistKey(card.artist))) continue
      byArtist.set(card.artist, [...(byArtist.get(card.artist) ?? []), card])
    }

    const seenTheMost = [...byArtist]
      .filter(([, cards]) => cards.length >= SHARED_CARDS)
      .map(([name, cards]) => ({ name, cards: cards.slice(0, SHARED_CARDS) }))
      .sort((a, b) => sharesOf(b.cards) - sharesOf(a.cards))
    if (seenTheMost.length === 0) return null

    const [{ name, cards }] = seenTheMost
    const slides: FeedSlide[] = [
      {
        kind: 'cards',
        title: `The art of ${name}`,
        note: `The cards you see the most, Premier, ${era}`,
        cards: cards.map((card) => ({
          name: card.name,
          art: card.art,
          figure: `In ${Math.round(card.share)}% of lists`,
        })),
      },
    ]
    return {
      kind: 'artist',
      slides: closed(slides, 'artist'),
      caption: captionOf('artist', {
        opening: inTurn(day, [
          `You have probably had their work in your hands this month. These are the most played cards illustrated by ${name}. Which one is your favourite?`,
          `We talk about what cards do. For once, look at them: these are the most played ones by ${name}.`,
          `One hand drew all of these: ${name}. How many did you recognise?`,
        ]),
        lines: cards.map((card) => card.name),
        italian: 'Le carte più giocate disegnate dalla stessa mano. Qual è la tua preferita?',
      }),
      subjects: [artistKey(name)],
    }
  }

  /** Six cards, and the deck they give away on the next picture. */
  async quiz(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const popular = scores.slice(0, POPULAR)
    for (const subject of popular) {
      if (told.has(quizKey(subject))) continue
      const clues = await this.cluesTo(subject, filters)
      if (clues) return this.quizAbout(subject, clues, era, filters, day)
    }
    return null
  }

  /** What nearly all its lists play and the others of its colours do not, the hardest first. */
  private async cluesTo(
    subject: DeckScore,
    filters: ListFilter[]
  ): Promise<{ name: string; art: string }[] | null> {
    const report = await this.sources.meta.getDeckCards(subject.leader, subject.base, filters)
    const given = shortName(subject.leader)
    const telling = report.cards
      .filter((card) => card.lift !== null && !card.name.includes(given))
      .filter((card) => card.decks / report.baseline.decks >= CLUE_INCLUSION)
      .sort((a, b) => b.lift! - a.lift!)
      .slice(0, SHARED_CARDS)
      .reverse()
    const art = await this.sources.artByListedName(telling.map((card) => card.name))
    const clues = telling
      .filter((card) => art.has(card.name))
      .map((card) => ({ name: listedName(card.name), art: art.get(card.name)! }))
    return clues.length === SHARED_CARDS ? clues : null
  }

  private async quizAbout(
    subject: DeckScore,
    clues: { name: string; art: string }[],
    era: string,
    filters: ListFilter[],
    day: IsoDate
  ): Promise<Composed> {
    const slides: FeedSlide[] = [
      {
        kind: 'cards',
        title: inTurn(day, ['Which deck is it?', 'Name the deck', 'Six cards. One leader. Who?']),
        note: 'Nearly every list of it plays these. Say it before you look',
        cards: clues.map((clue, index) => ({ ...clue, figure: `Clue ${index + 1}` })),
      },
      {
        kind: 'spotlight',
        deck: socialDeck(subject, await this.sources.leaderArt()),
        headline: 'Did you get it?',
        figures: [
          { value: fieldShare(subject), label: 'of the field' },
          { value: percent(subject.metaWinPercentage), label: 'against the field' },
          { value: count(subject.entries), label: 'lists read' },
        ],
      },
    ]
    const best = await this.sources.bestListOf(subject, filters)
    if (best) slides.push(await this.sources.listOf(best, day))

    return {
      kind: 'quiz',
      slides: closed(slides, 'quiz'),
      // The name of the deck stays in the pictures, or the caption would give it away.
      caption: captionOf('quiz', {
        opening: inTurn(day, [
          `Six cards, one deck. Which one is it? Write your answer, then look at the next picture. Premier, ${era}.`,
          `Your opponent has played these six cards. What is their leader? Premier, ${era}. The answer is on the next picture.`,
          `How many clues do you need? They go from the hardest to the easiest. Premier, ${era}.`,
        ]),
        italian: 'Sei carte, un mazzo solo. Qual è? Scrivilo prima di guardare l’immagine dopo.',
      }),
      subjects: [quizKey(subject)],
    }
  }

  /** A card its own players do not agree on. */
  async copies(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `select c.id, c.name, c.front_art as art, count(*)::int as lists,
              array[${COPIES.map((copies) => `(count(*) filter (where dc.quantity = ${copies}))::int`).join(', ')}]
                as counts
       ${FROM_ENTRIES}
       join deck_cards dc on dc.entry_id = e.id and dc.zone = 'main'
       join cards c on c.id = dc.card_id
       where t.finished and dc.quantity <= ${MAX_COPIES}${scope.sql}
       group by c.id, c.name, c.front_art
       having count(*) >= :fewest`,
      { ...scope.bindings, fewest: LISTS_THAT_DISAGREE }
    )
    const cards = result.rows as SplitCard[]
    const [card] = cards
      .filter(({ id }) => !told.has(`copies:${id}`))
      .sort((a, b) => agreementOn(a) - agreementOn(b))
    if (!card || agreementOn(card) > MOST_AGREEMENT) return null

    const byLists = COPIES.map((copies) => ({ copies, lists: card.counts[copies - 1] })).sort(
      (a, b) => b.lists - a.lists
    )
    const [most, ...others] = byLists
    const asked = [most.copies, others[0].copies].sort().map((copies) => COPY_WORDS[copies])
    return storyOf('copies', `copies:${card.id}`, {
      kind: 'story-card',
      title: `${capitalized(asked[0])} or ${asked[1]}?`,
      name: card.name,
      art: card.art,
      figure: {
        value: wholePercent(most.lists, card.lists),
        label: `of the lists with it play ${COPY_WORDS[most.copies]}`,
      },
      note: `${others
        .map(({ copies, lists }) => `${wholePercent(lists, card.lists)} play ${COPY_WORDS[copies]}`)
        .join(', ')}. Premier, ${era}`,
    })
  }

  /** A card of a set nobody has played yet, the last ones shown first. */
  async reveal(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { filters } = await this.sources.scopeOn(day)
    const played = filters.find(({ field }) => field === 'set')?.value
    const toCome = SET_IN_ORDER.slice(SET_IN_ORDER.findIndex((code) => code === played) + 1)
    const cards = await Card.query({ client: transactionService.getTransaction() })
      .whereIn('set', toCome)
      .whereNot('type', 'like', '%Token%')
      .where('createdAt', '<', daysAfter(day, 1))
      .orderBy('createdAt', 'desc')
      .orderByRaw(`type = 'Leader' desc, id`)
    const card = cards.find(({ id }) => !told.has(`reveal:${id}`))
    if (!played || !card) return null

    return storyOf('reveal', `reveal:${card.id}`, {
      kind: 'story-card',
      title: `Coming in ${card.setName ?? card.set}`,
      name: card.name,
      // A leader lies on its side until it is deployed.
      art: (card.type === 'Leader' && card.backArt) || card.frontArt,
      figure: { value: 'New', label: `${card.type.toLowerCase()}, ${card.subtitle ?? card.name}` },
      note: 'Would you play it?',
    })
  }

  /** The cards of the scope with the share of the lists that have them, from the most played. */
  private async mostPlayed(filters: ListFilter[], zone: 'main' | 'side'): Promise<PlayedCard[]> {
    const scope = tournamentScope(filters)
    const result = await transactionService.getTransaction().rawQuery(
      `with lists as (
         select e.id
         ${FROM_ENTRIES}
         where t.finished and e.deck_state = 'complete'${scope.sql}
       )
       select c.id, c.name, c.front_art as art, c.artist,
              count(distinct dc.entry_id) * 100.0::float8 / (select count(*) from lists) as share
       from lists
       join deck_cards dc on dc.entry_id = lists.id and dc.zone = :zone
       join cards c on c.id = dc.card_id
       group by c.id, c.name, c.front_art, c.artist
       order by share desc, c.id`,
      { ...scope.bindings, zone }
    )
    return result.rows
  }
}

const priceRows = (title: string, lists: Priced[]): FeedSlide => ({
  kind: 'rows',
  title,
  note: 'Last weekend in Premier, whole lists at Cardmarket prices',
  columns: ['finished', 'price'],
  rows: lists.slice(0, ROWS).map(({ finisher, price }) => ({
    deck: finisher.deck,
    name: finisher.player,
    detail: deckName(finisher.deck),
    figures: [ordinal(finisher.rank), listPrice(price)],
    tone: null,
  })),
})

type SplitCard = { id: number; name: string; art: string; lists: number; counts: number[] }

/** How many of its lists play the commonest number of copies: the lower, the hotter the debate. */
const agreementOn = ({ lists, counts }: SplitCard) => Math.max(...counts) / lists

const sharesOf = (cards: PlayedCard[]) => cards.reduce((sum, { share }) => sum + share, 0)
const capitalized = (word: string) => word[0].toUpperCase() + word.slice(1)

const cheapKey = (finisher: Finisher) => `cheap:${finisher.entryId}`
const artistKey = (name: string) => `artist:${name}`
const quizKey = (deck: DeckScore) => `quiz:${deck.label}`

const COPIES = [1, 2, 3]
const COPY_WORDS: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three' }

/** The best finishes first: a search through every list of the weekend finds nothing better. */
const LISTS_SEARCHED = 40
/** A price older than this is not what the card costs. */
const PRICES_LAST = 21
const POPULAR = 12
/** Under this a card is a choice, and a clue that may be wrong. */
const CLUE_INCLUSION = 0.7
const LISTS_THAT_DISAGREE = 200
const MOST_AGREEMENT = 0.55
