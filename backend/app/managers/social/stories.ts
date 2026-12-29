import type CardPosts from '#managers/social/card_posts'
import type OddsPosts from '#managers/social/odds_posts'
import type PeoplePosts from '#managers/social/people_posts'
import type SocialSources from '#managers/social/sources'
import {
  PLAYERS_WORTH_TELLING,
  entryKey,
  featOf,
  hasDeck,
  type Finisher,
} from '#managers/social/sources'
import { lostRoundOne } from '#managers/social/tales'
import { sleepersOf } from '#managers/social/meta_posts'
import {
  cardPrice,
  count,
  dayOfMonth,
  daysAfter,
  deckName,
  faceKey,
  fieldShare,
  isWeekend,
  monthName,
  ordinal,
  percent,
  shortName,
  socialDeck,
  storyOf,
  type Composed,
} from '#managers/social/words'
import {
  CURIOSITY_KINDS,
  POSTS_MARKET,
  type CuriosityKind,
  type SocialKind,
} from '#constants/social'
import { previousWeek, today, weekEnd, weekendOf, weekStart, type IsoDate } from '#constants/weeks'

/** One screen each: a champion with their list, or one thing worth knowing. */
export default class Stories {
  constructor(
    private sources: SocialSources,
    private cards: CardPosts,
    private odds: OddsPosts,
    private people: PeoplePosts
  ) {}

  /**
   * A story for everybody who won an event in those days and has not had one, from the
   * biggest event down, after the one that opens their weekend. `to` is the day they go out.
   */
  async champions(from: IsoDate, to: IsoDate, told: ReadonlySet<string>): Promise<Composed[]> {
    const finishers = await this.sources.championsBetween(from, to)
    const winners = finishers.filter((winner) => hasDeck(winner) && !told.has(entryKey(winner)))
    const weeks = [...new Set(winners.map((winner) => weekStart(winner.date)))].sort()

    const stories: Composed[] = []
    for (const week of weeks) {
      const ofWeek = winners.filter((winner) => weekStart(winner.date) === week)
      if (ofWeek.some(wonAtTheWeekend) && !told.has(weekendKey(week))) stories.push(opening(week))
      for (const winner of ofWeek) stories.push(await this.champion(winner, to))
    }
    return stories
  }

  private async champion(winner: Finisher, day: IsoDate): Promise<Composed> {
    const list = winner.hasList
      ? await this.sources.decklistOf(winner, day)
      : { deck: winner.deck, baseCard: null, main: [], side: [], others: null }
    return storyOf('champion', entryKey(winner), {
      kind: 'story-champion',
      player: winner.player,
      feat: featOf(winner),
      figures: [
        { value: count(winner.players), label: 'players' },
        ...(winner.record ? [{ value: winner.record, label: 'in matches' }] : []),
        { value: winner.format, label: 'format' },
      ],
      ...list,
    })
  }

  /**
   * About whatever has been left alone the longest, so a day never says the same kind of
   * thing twice. `recent` is what the last curiosities were, the newest first.
   */
  async curiosity(
    day: IsoDate,
    told: ReadonlySet<string>,
    recent: SocialKind[]
  ): Promise<Composed | null> {
    for (const kind of longestSilentFirst(recent)) {
      const story = await this.curiosityAbout(kind, day, told)
      if (story) return story
    }
    return null
  }

  private async curiosityAbout(
    kind: CuriosityKind,
    day: IsoDate,
    told: ReadonlySet<string>
  ): Promise<Composed | null> {
    if (kind === 'duel') return this.duel(day, told)
    if (kind === 'card') return this.card(day, told)
    if (kind === 'price') return this.price(day, told)
    if (kind === 'unbeaten') return this.unbeaten(day, told)
    if (kind === 'country') return this.country(day, told)
    if (kind === 'throwback') return this.throwback(day, told)
    if (kind === 'underdog') return this.underdog(day, told)
    if (kind === 'nemesis') return this.nemesis(day, told)
    if (kind === 'comeback') return this.comeback(day, told)
    if (kind === 'tech') return this.tech(day, told)
    if (kind === 'odds') return this.odds.story(day, told)
    if (kind === 'cheap') return this.cards.cheap(day, told)
    if (kind === 'copies') return this.cards.copies(day, told)
    if (kind === 'reveal') return this.cards.reveal(day, told)
    if (kind === 'pilot') return this.people.pilot(day, told)
    if (kind === 'rivals') return this.people.rivals(day, told)
    return this.sleeper(day, told)
  }

  /** The most lopsided meeting of a popular deck that has not been told yet. */
  private async duel(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const popular = scores.slice(0, POPULAR)
    const art = await this.sources.leaderArt()

    for (const deck of popular) {
      if (told.has(faceKey(deck.leader))) continue
      const met = await this.sources.toldMatchups(deck, filters)
      const best = met.find(
        (matchup) =>
          matchup.winPercentage >= LOPSIDED && !told.has(duelKey(deckName(deck), deckName(matchup)))
      )
      if (!best) continue

      const rate = Math.round(best.winPercentage)
      return storyOf('duel', duelKey(deckName(deck), deckName(best)), {
        kind: 'story-duel',
        title: 'Who wins when they meet?',
        decks: [socialDeck(deck, art), socialDeck(best, art)],
        rates: [`${rate}%`, `${100 - rate}%`],
        note: `Games won over ${best.matches} matches in Premier, ${era}`,
      })
    }
    return null
  }

  /** One of the cards the field packs the most. */
  private async card(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const { mostPlayed } = await this.sources.meta.getCardHighlights(filters, CARDS_TO_PICK_FROM)
    const card = mostPlayed.find(({ cardId }) => !told.has(`card:${cardId}`))
    const art = card && (await this.sources.artOfCard(card.cardId))
    if (!card || !art) return null

    return storyOf('card', `card:${card.cardId}`, {
      kind: 'story-card',
      title: 'Is it in your deck?',
      name: card.name,
      art,
      figure: { value: percent(card.inclusion), label: 'of the lists play it' },
      note: `${count(card.decks)} main decks in Premier, ${era}`,
    })
  }

  /** What went up in price. The market is only known as it is today, so no other day has one. */
  private async price(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    if (day !== today()) return null

    const { filters } = await this.sources.scopeOn(day)
    const { priceMoves } = await this.sources.meta.getCardHighlights(filters, CARDS_TO_PICK_FROM)
    const { risers, days } = priceMoves[POSTS_MARKET]
    const card = risers.find(({ cardId }) => !told.has(`price:${cardId}`))
    const art = card && (await this.sources.artOfCard(card.cardId))
    if (!card || !art) return null

    return storyOf('price', `price:${card.cardId}`, {
      kind: 'story-card',
      title: 'Its price is going up',
      name: card.name,
      art,
      figure: {
        value: `+${Math.round(card.changePercentage)}%`,
        label: `in ${days} days`,
      },
      note: `From ${cardPrice(card.previous)} to ${cardPrice(card.price)} on Cardmarket`,
    })
  }

  /** Somebody who went through a whole event of last weekend without losing a match. */
  private async unbeaten(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const week = previousWeek(day)
    const finishers = await this.sources.topEightsBetween(week, weekEnd(week))
    const player = finishers.find(
      (finisher) =>
        hasDeck(finisher) && isUnbeaten(finisher.record) && !told.has(unbeatenKey(finisher))
    )
    if (!player) return null

    return storyOf('unbeaten', unbeatenKey(player), {
      kind: 'story-fact',
      deck: player.deck,
      title: 'Nobody beat them',
      value: player.record!,
      text: `${player.player} ${featOf(player)}`,
      note: `${deckName(player.deck)}, ${count(player.players)} players`,
    })
  }

  /** What one country plays more than the others. */
  private async country(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const countries = await this.sources.decksByCountry(filters)
    const choice = countries.find(
      ({ country, deck }) =>
        !told.has(`country:${country}`) && !told.has(faceKey(deck.leader ?? ''))
    )
    if (!choice) return null

    return storyOf('country', `country:${choice.country}`, {
      kind: 'story-fact',
      deck: choice.deck,
      title: `${choice.country} loves this deck`,
      value: percent(choice.share),
      text: `of its decks are ${deckName(choice.deck)}`,
      note: `Everywhere else it is ${percent(choice.elsewhere)}. Premier, ${era}`,
    })
  }

  /** The biggest event of the same weekend a year before: 364 days, so a Saturday is a Saturday. */
  private async throwback(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const then = daysAfter(day, -364)
    const winners = await this.sources.winnersBetween(weekStart(then), weekEnd(then))
    const winner = winners.find(hasDeck)
    const thatWeek = `throwback:${weekStart(then)}`
    if (!winner || told.has(thatWeek)) return null

    return storyOf('throwback', thatWeek, {
      kind: 'story-fact',
      deck: winner.deck,
      title: 'One year ago this week',
      value: winner.player,
      text: featOf(winner),
      note: `${deckName(winner.deck)}, ${count(winner.players)} players`,
    })
  }

  /** A deck few people bring and that surely wins more than it loses. */
  private async sleeper(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const { era, filters } = await this.sources.scopeOn(day)
    const scores = await this.sources.meta.getDeckScores(filters)
    const deck = sleepersOf(scores).find(
      ({ label, leader }) => !told.has(`sleeper:${label}`) && !told.has(faceKey(leader))
    )
    if (!deck) return null

    return storyOf('sleeper', `sleeper:${deck.label}`, {
      kind: 'story-fact',
      deck: socialDeck(deck, await this.sources.leaderArt()),
      title: 'Few people play it',
      value: percent(deck.metaWinPercentage),
      text: `is what ${shortName(deck.leader)} ${deck.base} wins against the field`,
      note: `${fieldShare(deck)} of the field in Premier, ${era}`,
    })
  }

  /** A leader nobody plays, in a top 8 of last weekend. */
  private async underdog(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    const unlikely = await this.sources.unlikelyTopEights(day)
    const finisher = unlikely.find(({ deck }) => !told.has(`underdog:${deck.leader}`))
    if (!finisher) return null

    const { era } = await this.sources.scopeOn(day)
    const { deck, lists, ofAll } = finisher
    return storyOf('underdog', `underdog:${deck.leader}`, {
      kind: 'story-fact',
      deck,
      title: 'Nobody plays it. Top 8 anyway',
      value: `${ordinal(finisher.rank)} of ${count(finisher.players)}`,
      text: `${finisher.player} with ${deck.leader}`,
      note: `${lists === 1 ? 'The only list' : `One of ${lists} lists`} out of ${count(ofAll)} in Premier, ${era}`,
    })
  }

  /** Who beat a champion who lost to nobody else. */
  private async nemesis(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    for (const champion of await this.lastChampions(day)) {
      if (told.has(nemesisKey(champion))) continue
      const matches = await this.sources.matchesOf(champion)
      const losses = matches.filter(({ result }) => result === 'loss')
      const deck =
        losses.length === 1 && socialDeck(losses[0].opponent, await this.sources.leaderArt())
      if (!deck || deck.leader === null) continue

      const [{ round, wins, losses: lost, opponent }] = losses
      const finish = opponent.rank === null ? '' : `, finished ${ordinal(opponent.rank)}`
      return storyOf('nemesis', nemesisKey(champion), {
        kind: 'story-fact',
        deck,
        title: 'The only one who beat the champion',
        value: opponent.playerName,
        text: `beat ${champion.player}, who then ${featOf(champion)}`,
        note: `${deckName(deck)}${finish}. ${round}, ${lost}-${wins}`,
      })
    }
    return null
  }

  /** Who lost the first match of an event and won the event. */
  private async comeback(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    for (const champion of await this.lastChampions(day)) {
      if (told.has(comebackKey(champion))) continue
      if (!lostRoundOne(await this.sources.matchesOf(champion))) continue

      return storyOf('comeback', comebackKey(champion), {
        kind: 'story-fact',
        deck: champion.deck,
        title: 'Lost round one. Won it all',
        value: champion.record!,
        text: `${champion.player} ${featOf(champion)}`,
        note: `${deckName(champion.deck)}, ${count(champion.players)} players`,
      })
    }
    return null
  }

  /** The card that won an event and that hardly anybody else has in the same deck. */
  private async tech(day: IsoDate, told: ReadonlySet<string>): Promise<Composed | null> {
    for (const champion of await this.lastChampions(day)) {
      if (!champion.hasList) continue
      const card = await this.sources.techOf(champion, day)
      if (!card || told.has(`tech:${card.name}`)) continue

      return storyOf('tech', `tech:${card.name}`, {
        kind: 'story-card',
        title: 'The card nobody saw coming',
        name: card.name,
        art: card.art,
        figure: {
          value: `${Math.round(card.playedBy)}%`,
          label: `of the other ${deckName(champion.deck)} lists play it`,
        },
        note: `${champion.player} had ${card.quantity} and ${featOf(champion)}`,
      })
    }
    return null
  }

  /** Last weekend's, from the biggest event down, the ones that prove something. */
  private async lastChampions(day: IsoDate): Promise<Finisher[]> {
    const week = previousWeek(day)
    const winners = await this.sources.winnersBetween(week, weekEnd(week))
    return winners.filter((winner) => hasDeck(winner) && winner.players >= PLAYERS_WORTH_TELLING)
  }
}

function longestSilentFirst(recent: SocialKind[]): CuriosityKind[] {
  const silence = (kind: CuriosityKind) => {
    const place = recent.indexOf(kind)
    return place === -1 ? recent.length : place
  }
  return [...CURIOSITY_KINDS].sort((a, b) => silence(b) - silence(a))
}

const wonAtTheWeekend = ({ date }: Finisher) => isWeekend(date)

function opening(week: IsoDate): Composed {
  const saturday = weekendOf(week)
  const sunday = weekEnd(week)
  const months = [...new Set([monthName(saturday), monthName(sunday)])]
  return storyOf('weekend', weekendKey(week), {
    kind: 'story-weekend',
    title: 'The champions of',
    days: `${dayOfMonth(saturday)}–${dayOfMonth(sunday)}`,
    month: months.join(' and '),
  })
}

/** "8-0-1": the middle one is what was lost. A short event proves little. */
function isUnbeaten(record: string | null): boolean {
  const [wins, losses] = (record ?? '').split('-').map(Number)
  return losses === 0 && wins >= WINS_WORTH_TELLING
}

/** The same two decks are one duel, whoever is named first. */
const duelKey = (one: string, other: string) => `duel:${[one, other].sort().join('|')}`
const weekendKey = (week: IsoDate) => `weekend:${week}`
const nemesisKey = (champion: Finisher) => `nemesis:${champion.entryId}`
const comebackKey = (champion: Finisher) => `comeback:${champion.entryId}`
const unbeatenKey = (finisher: Finisher) => `unbeaten:${finisher.entryId}`

const POPULAR = 12
/** In games: a deck that wins 55 of a hundred wins 58 matches of a hundred. */
const LOPSIDED = 55
const CARDS_TO_PICK_FROM = 25
const WINS_WORTH_TELLING = 5
