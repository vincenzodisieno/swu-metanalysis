import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import encryption from '@adonisjs/core/services/encryption'
import FillSocialPage from '#jobs/fill_social_page'
import PublishSocialPosts from '#jobs/publish_social_posts'
import PublishSocialStories from '#jobs/publish_social_stories'
import type Card from '#models/card'
import CardPricePoint from '#models/card_price_point'
import CardTranslation from '#models/card_translation'
import DeckCard from '#models/deck_card'
import Entry from '#models/entry'
import Match from '#models/match'
import Player from '#models/player'
import Round from '#models/round'
import SocialAccount from '#models/social_account'
import SocialChannel from '#models/social_channel'
import SocialPost from '#models/social_post'
import UpcomingTournament from '#models/upcoming_tournament'
import { inTransaction } from '#managers/social/publisher'
import SocialManager, { type SocialDay, type SocialPage } from '#managers/social_manager'
import type {
  BarsSlide,
  CardsSlide,
  FeedSlot,
  JourneySlide,
  LadderSlide,
  ListSlide,
  NumberSlide,
  RowsSlide,
  SidesSlide,
  SocialSlide,
  SpotlightSlide,
  StoryChampionSlide,
  StoryFactSlide,
  StoryNumberSlide,
  StripsSlide,
  TallySlide,
  WinnerSlide,
} from '#constants/social'
import {
  CAPTION_LIMIT,
  CURIOSITY_HOURS,
  CURIOSITY_KINDS,
  CURIOSITY_SLOTS,
  FEED_KINDS,
  FEED_SLOTS,
  SOCIAL_WEEK,
} from '#constants/social'
import { PERMISSION_SLUGS } from '#constants/permissions'
import { createUserWithPermission } from './helpers.js'
import {
  beats,
  createCard,
  createEvent,
  enter,
  HERA,
  lists,
  THRAWN,
  type Deck,
  type Event,
} from './small_field.js'

const SOCIAL = '/api/v1/social'
/** Years after anything the development database holds, so only these tournaments are told. */
const SATURDAY = '2041-03-02'
const FRIDAY = '2041-03-01'
const SUNDAY = '2041-03-03'
const MONDAY = '2041-03-04'
const TUESDAY = '2041-03-05'
/** And years before the game came out, for the days that have to be over. */
const PAST_MONDAY = '2019-02-25'
const PAST_SATURDAY = '2019-03-02'
const PAST_SUNDAY = '2019-03-03'
const PAST_TUESDAY = '2019-03-05'
const PAST_WEDNESDAY = '2019-03-06'
const PAST_THURSDAY = '2019-03-07'
const PAST_FRIDAY = '2019-03-08'
const NEXT_SATURDAY = '2019-03-09'
const PAST_NEXT_MONDAY = '2019-03-04'
const NEXT_WEDNESDAY = '2019-03-13'
const UNPUBLISHED: Deck = { leader: 'Unknown', base: 'Unknown' }

const keeper = () => createUserWithPermission(PERMISSION_SLUGS.SOCIAL_MANAGE)
const dataOf = <T>(body: unknown): T => (body as { data: T }).data

async function won(
  date: string,
  deck: Deck,
  players = 32,
  format: 'Premier' | 'Eternal' = 'Premier'
) {
  const event = await createEvent('Testland', { date, players })
  await event.tournament
    .merge({ location: 'Small Shop, Piccolo Town - PT, Testland', format })
    .save()
  return enter(event, deck, { rank: 1 })
}

type PostsPayload = { day?: string; slot?: string; publish?: string; posts?: number[] }

/** The evening's post, unless a test asks for another. */
const run = (payload: PostsPayload) =>
  perform(new PublishSocialPosts(), { slot: 'evening', ...payload })

const tell = (payload: { day: string; slot?: string }) =>
  perform(new PublishSocialStories(), payload)

const fill = (payload: { dateFrom?: string; dateTo?: string }) =>
  perform(new FillSocialPage(), payload)

type SocialJob = PublishSocialPosts | PublishSocialStories | FillSocialPage

async function perform(job: SocialJob, payload: object) {
  Object.defineProperty(job, 'context', { value: { jobId: `social-${Date.now()}` } })
  Object.defineProperty(job, 'payload', { value: payload })
  return job.perform()
}

const postOf = (day: string, slot: FeedSlot = 'evening') =>
  SocialPost.query().where({ day, slot, place: 'feed' }).firstOrFail()

/** The one that opens a weekend has tests of its own. */
const storiesOf = (day: string) =>
  SocialPost.query().where({ day, place: 'story' }).whereNot('kind', 'weekend').orderBy('id')

const openings = () => SocialPost.query().where('kind', 'weekend').orderBy('id')

async function slidesOf(day: string, slot: FeedSlot = 'evening'): Promise<SocialSlide[]> {
  const post = await postOf(day, slot)
  return post.slides
}

const listIn = (slides: SocialSlide[]) =>
  slides.find((slide): slide is ListSlide => slide.kind === 'list')!

/** Its list, published, with these cards. */
async function listed(entry: Entry, ...cards: Card[]) {
  await entry.merge({ deckState: 'complete' }).save()
  for (const card of cards) await lists(entry, card)
}

/** Everybody at once: one at a time, five hundred lists take longer than the test may. */
async function crowd({ tournament }: Event, deck: Deck, size: number) {
  const names = Array.from({ length: size }, (_, seat) => ({
    name: `Crowd ${tournament.id}-${deck.leader}-${seat}`,
  }))
  const players = await Player.createMany(names)
  return Entry.createMany(
    players.map((player) => ({
      tournamentId: tournament.id,
      playerId: player.id,
      leaderName: deck.leader,
      baseName: deck.base,
    }))
  )
}

const roundOf = async ({ tournament }: Event, name: string): Promise<Event> => ({
  tournament,
  round: await Round.create({ tournamentId: tournament.id, name }),
})

/** Loses the first round to somebody, beats three others and meets that somebody again. */
async function comesBack(date: string) {
  const event = await createEvent('Testland', { date, players: 40 })
  const champion = await enter(event, HERA, { rank: 1 })
  const rival = await enter(event, THRAWN, { rank: 2 })
  await beats(event, rival, champion)
  for (const name of ['Round 2', 'Round 3', 'Semifinals']) {
    await beats(await roundOf(event, name), champion, await enter(event, THRAWN, { rank: 9 }))
  }
  await beats(await roundOf(event, 'Finals'), champion, rival)
  return { event, champion, rival }
}

type Road = {
  /** A letter a round: won, lost or drawn. */
  road: string
  players: number
  /** How many of them finished at each rank: more than fit in one event, but only counted. */
  ranks: Record<number, number>
}

async function playedSixRounds(event: Event, roads: Road[]) {
  const others = ['Round 2', 'Round 3', 'Round 4', 'Round 5', 'Round 6']
  const rounds = [event]
  for (const name of others) rounds.push(await roundOf(event, name))
  const opponent = await enter(event, THRAWN)

  const everybody = await crowd(
    event,
    HERA,
    roads.reduce((sum, { players }) => sum + players, 0)
  )

  const matches: Partial<Match>[] = []
  for (const { road, players, ranks } of roads) {
    const entries = everybody.splice(0, players)
    const finishes = Object.entries(ranks).flatMap(([rank, size]) => Array(size).fill(rank))
    for (const [seat, rank] of finishes.entries()) {
      await entries[seat].merge({ rank: Number(rank) }).save()
    }
    for (const entry of entries) {
      for (const [index, letter] of [...road].entries()) {
        matches.push(sideOf(rounds[index], entry, opponent, RESULTS[letter]))
      }
    }
  }
  await Match.createMany(matches)
}

/** The same two, over and over. */
async function meets(
  event: Event,
  one: Entry,
  other: Entry,
  { wins, losses }: { wins: number; losses: number }
) {
  const results: Match['winner'][] = [
    ...Array(wins).fill('player'),
    ...Array(losses).fill('opponent'),
  ]
  await Match.createMany(results.map((winner) => sideOf(event, one, other, winner)))
}

/** One side of a match is enough for what is only counted. */
const sideOf = ({ round }: Event, entry: Entry, opponent: Entry, winner: Match['winner']) => ({
  roundId: round.id,
  entryId: entry.id,
  opponentEntryId: opponent.id,
  winner,
  wins: winner === 'player' ? 2 : 0,
  losses: winner === 'opponent' ? 2 : 0,
  draws: 0,
  original: true,
})

const RESULTS: Record<string, Match['winner']> = { W: 'player', L: 'opponent', D: 'draw' }

async function leaderOf(name: string, side: 'Heroism' | 'Villainy') {
  const card = await createCard(name, 'Of Tests')
  await card.merge({ type: 'Leader', aspects: [side] }).save()
  return card.id
}

const priced = (card: Card, market: number) =>
  CardPricePoint.create({
    cardId: card.id,
    source: 'cardmarket',
    variant: 'Standard',
    day: DateTime.fromISO(PAST_SATURDAY),
    market,
  })

const winnersIn = (slides: SocialSlide[]) =>
  slides.filter((slide): slide is WinnerSlide => slide.kind === 'winner')

test.group('Social posts', () => {
  test('Saturday tells who won so far, and Sunday leaves its winners to Monday', async ({
    assert,
  }) => {
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    await won(SUNDAY, THRAWN)
    await perform(new PublishSocialPosts(), { day: SUNDAY, publish: 'no' })

    const saturday = await postOf(SATURDAY)
    const [first] = winnersIn(saturday.slides)
    assert.equal(first.deck.leader, 'Hera Syndulla')
    assert.equal(first.feat, 'won the Planetary Qualifier in Piccolo Town, PT, Testland')
    assert.include(saturday.caption, 'Saturday’s winners')
    assert.isNull(await SocialPost.query().where({ day: SUNDAY, kind: 'winners' }).first())
  })

  test('at noon on Saturday nobody has won yet, so the evening is not written', async ({
    assert,
  }) => {
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, slot: 'midday,afternoon', publish: 'no' })
    assert.isNull(await SocialPost.query().where({ day: SATURDAY, slot: 'evening' }).first())
  })

  test('a winner of the middle of the week is not called Saturday’s', async ({ assert }) => {
    await won(FRIDAY, THRAWN)
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })

    const { caption } = await postOf(SATURDAY)
    assert.include(caption, 'The week’s winners')
    assert.notInclude(caption, 'Saturday')
  })

  test('the posts of a day never have a subject in common', async ({ assert }) => {
    for (const day of SOCIAL_WEEK) {
      const kinds = FEED_SLOTS.flatMap((slot) => day[slot])
      assert.lengthOf(new Set(kinds), kinds.length)
    }
  })

  test('a winner whose list was never published is named, without a poster', async ({ assert }) => {
    await won(SATURDAY, HERA)
    await won(SATURDAY, UNPUBLISHED)
    await run({ day: SATURDAY, publish: 'no' })

    const slides = await slidesOf(SATURDAY)
    assert.lengthOf(winnersIn(slides), 1)
    const table = slides.find((slide): slide is RowsSlide => slide.kind === 'rows')
    assert.lengthOf(table!.rows, 2)
    assert.isTrue(table!.rows.some((row) => row.detail.startsWith('deck not published')))
  })

  test('Monday tells the whole weekend, however long, within what Instagram takes', async ({
    assert,
  }) => {
    for (let index = 0; index < 45; index += 1) await won(SATURDAY, index % 3 ? HERA : THRAWN)
    await run({ day: MONDAY, publish: 'no' })

    const post = await postOf(MONDAY)
    assert.isAtMost(post.caption.length, CAPTION_LIMIT)
    assert.include(post.caption, 'And more in the pictures')
    assert.isAtMost(post.slides.length, 20)
    const told = post.slides.flatMap((slide) => (slide.kind === 'rows' ? slide.rows : []))
    assert.lengthOf(told, 45)
  })

  test('Tuesday shows the lists that won, card by card', async ({ assert }) => {
    const entry = await won(SATURDAY, HERA)
    await entry.merge({ deckState: 'complete' }).save()
    await DeckCard.create({ entryId: entry.id, name: 'Ghost Crew', quantity: 3, zone: 'main' })
    await DeckCard.create({ entryId: entry.id, name: 'Spare Part', quantity: 2, zone: 'side' })
    await run({ day: TUESDAY, publish: 'no' })

    const slides = await slidesOf(TUESDAY)
    const list = slides.find((slide): slide is ListSlide => slide.kind === 'list')
    assert.containsSubset(list!.main, [{ name: 'Ghost Crew', quantity: 3 }])
    assert.containsSubset(list!.side, [{ name: 'Spare Part', quantity: 2 }])
  })

  test('a list says which of its cards hardly anybody else plays', async ({ assert }) => {
    const usual = await createCard('Usual Trooper')
    const odd = await createCard('Odd Trooper')
    const event = await createEvent('Testland', { date: PAST_MONDAY })
    const beaten = await enter(event, THRAWN)
    for (let others = 0; others < 15; others += 1) {
      const entry = await enter(event, HERA)
      await listed(entry, usual)
      await beats(event, entry, beaten)
    }
    await listed(await won(PAST_SATURDAY, HERA), usual, odd)
    await run({ day: PAST_TUESDAY, publish: 'no' })

    const list = listIn(await slidesOf(PAST_TUESDAY))
    assert.equal(list.others, 15)
    assert.deepEqual(Object.fromEntries(list.main.map(({ name, playedBy }) => [name, playedBy])), {
      'Usual Trooper': null,
      'Odd Trooper': 0,
    })
  })

  test('with few other lists of the deck, none of its cards is called rare', async ({ assert }) => {
    const odd = await createCard('Odd Trooper')
    await listed(await won(PAST_SATURDAY, HERA), odd)
    await run({ day: PAST_TUESDAY, publish: 'no' })

    const list = listIn(await slidesOf(PAST_TUESDAY))
    assert.isNull(list.others)
    assert.deepEqual(
      list.main.map(({ playedBy }) => playedBy),
      [null]
    )
  })

  test('a country is told by what it plays more than the others, not by what everybody plays', async ({
    assert,
  }) => {
    const own: [string, Deck][] = [
      ['Testland', THRAWN],
      ['Otherland', { leader: 'Zeb', base: 'Echo Base' }],
      ['Farland', { leader: 'Kanan', base: 'Echo Base' }],
    ]
    for (const [country, deck] of own) {
      const event = await createEvent(country, { date: PAST_SATURDAY })
      for (let seat = 0; seat < 60; seat += 1) await enter(event, seat < 40 ? HERA : deck)
    }
    await run({ day: PAST_THURSDAY, slot: 'midday', publish: 'no' })

    const post = await postOf(PAST_THURSDAY, 'midday')
    assert.equal(post.kind, 'countries')
    const [cover] = post.slides as BarsSlide[]
    assert.sameMembers(
      cover.bars.map((bar) => `${bar.name}: ${bar.deck.leader} ${bar.figure}`),
      ['Testland: Grand Admiral Thrawn +33.3', 'Otherland: Zeb +33.3', 'Farland: Kanan +33.3']
    )
  })

  test('at midday on Monday the biggest event of the weekend tells its top 8', async ({
    assert,
  }) => {
    await won(SATURDAY, THRAWN, 24)
    const event = await createEvent('Testland', { date: SUNDAY, players: 90 })
    for (const rank of [1, 2, 3, 4]) await enter(event, HERA, { rank })
    await run({ day: MONDAY, slot: 'midday', publish: 'no' })

    const [cover] = (await slidesOf(MONDAY, 'midday')) as StripsSlide[]
    assert.equal(cover.kind, 'strips')
    assert.include(cover.note, '90 players')
    assert.deepEqual(
      cover.strips.map((strip) => strip.detail.split(',')[0]),
      ['1st', '2nd', '3rd', '4th']
    )
  })

  test('Wednesday tells how somebody won, match by match, one week in two', async ({ assert }) => {
    await comesBack(PAST_SATURDAY)
    await comesBack(NEXT_SATURDAY)
    await run({ day: PAST_WEDNESDAY, slot: 'midday', publish: 'no' })
    await run({ day: NEXT_WEDNESDAY, slot: 'midday', publish: 'no' })

    const post = await postOf(PAST_WEDNESDAY, 'midday')
    assert.equal(post.kind, 'journey')
    assert.include(post.caption, 'Lost round one. Won it all.')
    const road = post.slides.find((slide): slide is JourneySlide => slide.kind === 'journey')!
    assert.deepEqual(
      road.matches.map(({ round, result, score }) => `${round} ${result} ${score}`),
      ['R1 loss 0-2', 'R2 win 2-0', 'R3 win 2-0', 'SF win 2-0', 'F win 2-0']
    )
    assert.equal(road.matches[0].detail, 'Grand Admiral Thrawn Security Complex, finished 2nd')
    assert.isNull(await SocialPost.query().where({ day: NEXT_WEDNESDAY, kind: 'journey' }).first())
  })

  test('a road with nothing to tell is not told', async ({ assert }) => {
    const event = await createEvent('Testland', { date: PAST_SATURDAY, players: 40 })
    const champion = await enter(event, HERA, { rank: 1 })
    for (const name of ['Round 2', 'Round 3', 'Round 4', 'Finals']) {
      await beats(await roundOf(event, name), champion, await enter(event, THRAWN))
    }
    await run({ day: PAST_WEDNESDAY, slot: 'midday', publish: 'no' })
    assert.isNull(await SocialPost.query().where({ kind: 'journey' }).first())
  })

  test('Wednesday evening is for the leaders nobody plays, once the set has enough lists', async ({
    assert,
  }) => {
    const rare = ['Zeb', 'Kanan', 'Sabine'].map((leader) => ({ leader, base: 'Echo Base' }))
    const event = await createEvent('Testland', { date: PAST_SATURDAY, players: 40 })
    await enter(event, HERA, { rank: 1 })
    for (const [index, deck] of rare.entries()) await enter(event, deck, { rank: index + 2 })
    await run({ day: PAST_WEDNESDAY, publish: 'no' })
    assert.isNull(
      await SocialPost.query().where({ day: PAST_WEDNESDAY, kind: 'underdogs' }).first()
    )

    await crowd(await createEvent('Testland', { date: PAST_MONDAY }), HERA, 500)
    await SocialPost.query().where({ day: PAST_WEDNESDAY }).delete()
    await run({ day: PAST_WEDNESDAY, publish: 'no' })

    const post = await postOf(PAST_WEDNESDAY)
    assert.equal(post.kind, 'underdogs')
    const [cover] = post.slides as StripsSlide[]
    assert.sameMembers(
      cover.strips.map((strip) => strip.name),
      ['Zeb', 'Kanan', 'Sabine']
    )
    assert.include(cover.strips[0].detail, 'of 40')
  })

  test('after a big event Tuesday says what everybody brought and what got through', async ({
    assert,
  }) => {
    const event = await createEvent('Testland', {
      date: PAST_SATURDAY,
      players: 210,
      cutSize: 12,
      type: 'Sector Qualifier',
    })
    await event.tournament.merge({ location: 'FFG Berlin, Germany' }).save()
    const decks: [Deck, number, number][] = [
      [HERA, 100, 2],
      [THRAWN, 20, 9],
      [{ leader: 'Zeb', base: 'Echo Base' }, 40, 1],
    ]
    let rank = 0
    for (const [deck, brought, made] of decks) {
      const entries = await crowd(event, deck, brought)
      for (const entry of entries.slice(0, made)) await entry.merge({ rank: ++rank }).save()
    }
    await run({ day: PAST_TUESDAY, slot: 'midday', publish: 'no' })

    const post = await postOf(PAST_TUESDAY, 'midday')
    assert.equal(post.kind, 'room')
    const [cover, table] = post.slides as [BarsSlide, RowsSlide]
    assert.equal(cover.note, 'Sector Qualifier in Berlin, Germany')
    assert.deepEqual(
      cover.bars.map((bar) => bar.figure),
      ['100', '40', '20']
    )
    assert.deepEqual(
      table.rows.map(({ name, figures, tone }) => [name, ...figures, tone]),
      [
        ['Grand Admiral Thrawn', '20', '45%', 'above'],
        ['Zeb', '40', '3%', null],
        ['Hera Syndulla', '100', '2%', null],
      ]
    )
  })

  test('before a big event Friday says what to expect, and before the others where to play', async ({
    assert,
  }) => {
    const event = await createEvent('Testland', { date: FRIDAY })
    const beaten = await enter(event, THRAWN)
    for (const leader of ['Zeb', 'Kanan', 'Sabine', 'Ezra', 'Chopper']) {
      await beats(event, await enter(event, { leader, base: 'Echo Base' }), beaten)
    }
    const announced = { date: DateTime.fromISO(SATURDAY), country: 'Germany', sourceUrl: 'x' }
    await UpcomingTournament.create({
      ...announced,
      name: 'Planetary Qualifier Bonn',
      format: 'Planetary Qualifier',
      city: 'Bonn',
    })
    await run({ day: FRIDAY, slot: 'midday', publish: 'no' })
    assert.isNull(await SocialPost.query().where({ day: FRIDAY, kind: 'preview' }).first())

    await SocialPost.query().where({ day: FRIDAY }).delete()
    await UpcomingTournament.create({
      ...announced,
      name: 'Sector Qualifier Berlin',
      format: 'Sector Qualifier',
      city: 'Berlin',
    })
    await run({ day: FRIDAY, slot: 'midday', publish: 'no' })

    const post = await postOf(FRIDAY, 'midday')
    assert.equal(post.kind, 'preview')
    const [cover] = post.slides as BarsSlide[]
    assert.equal(cover.title, 'What to expect in Berlin')
    assert.lengthOf(cover.bars, 5)
  })

  test('Saturday at midday says what a record is worth, and the week after what losing round one costs', async ({
    assert,
  }) => {
    const event = await createEvent('Testland', { date: PAST_MONDAY })
    await playedSixRounds(event, [
      { road: 'WWWWWW', players: 100, ranks: { 1: 3, 8: 97 } },
      { road: 'WWWWWL', players: 100, ranks: { 8: 75 } },
      { road: 'WWWWLD', players: 100, ranks: { 8: 60 } },
      { road: 'LWWWWL', players: 100, ranks: { 1: 1, 8: 7 } },
    ])
    await run({ day: PAST_SATURDAY, slot: 'midday', publish: 'no' })
    await run({ day: NEXT_SATURDAY, slot: 'midday', publish: 'no' })

    const record = await postOf(PAST_SATURDAY, 'midday')
    assert.equal(record.kind, 'record')
    const ladder = record.slides.find((slide): slide is LadderSlide => slide.kind === 'ladder')!
    assert.deepEqual(
      ladder.steps.map(({ label, figure }) => `${label}: ${figure}`),
      ['6-0: 100%', '5-1: 75%', '4-1-1: 60%', '4-2: 8%']
    )
    const roundOne = await postOf(NEXT_SATURDAY, 'midday')
    assert.equal(roundOne.kind, 'roundone')
    const figures = roundOne.slides.filter((slide): slide is NumberSlide => slide.kind === 'number')
    assert.deepEqual(
      figures.map(({ value }) => value),
      ['8%', '1 in 4']
    )
  })

  test('a side of the Force wins only by more than chance', async ({ assert }) => {
    const event = await createEvent('Testland', { date: PAST_SATURDAY })
    const light = await enter(event, HERA)
    const dark = await enter(event, THRAWN)
    await light.merge({ leaderCardId: await leaderOf('Hera', 'Heroism') }).save()
    await dark.merge({ leaderCardId: await leaderOf('Thrawn', 'Villainy') }).save()
    const titleOf = async () => {
      await run({ day: PAST_SUNDAY, slot: 'afternoon', publish: 'no' })
      const post = await postOf(PAST_SUNDAY, 'afternoon')
      const [cover] = post.slides as SidesSlide[]
      await post.delete()
      return cover.title
    }

    await meets(event, light, dark, { wins: 160, losses: 60 })
    assert.equal(await titleOf(), 'The light side is winning')
    await meets(event, light, dark, { wins: 0, losses: 80 })
    assert.equal(await titleOf(), 'The Force is in balance')
  })

  test('the cheapest top 8 is the cheapest whose every card has a price', async ({ assert }) => {
    const event = await createEvent('Testland', { date: PAST_SATURDAY })
    const shared = await createCard('Shared')
    await priced(shared, 1)
    for (const [index, price] of [50, 10, 30, 40, 20, 60, null].entries()) {
      const entry = await enter(event, HERA, { rank: index + 1 })
      await entry.merge({ leaderCardId: shared.id, baseCardId: shared.id }).save()
      const card = await createCard(`Card ${index}`)
      if (price !== null) await priced(card, price)
      await listed(entry, card)
    }
    await run({ day: PAST_NEXT_MONDAY, slot: 'afternoon', publish: 'no' })

    const post = await postOf(PAST_NEXT_MONDAY, 'afternoon')
    assert.equal(post.kind, 'budget')
    const [table] = post.slides.filter((slide): slide is RowsSlide => slide.kind === 'rows')
    assert.deepEqual(
      table.rows.map(({ figures }) => figures.join(' ')),
      ['2nd €32', '5th €62', '3rd €92', '4th €122', '1st €152', '6th €182']
    )
  })

  test('the cards nobody saw coming are told with who had the idea', async ({ assert }) => {
    const usual = await createCard('Usual Trooper')
    const before = await createEvent('Testland', { date: PAST_MONDAY })
    const beaten = await enter(before, THRAWN)
    for (let others = 0; others < 15; others += 1) {
      const entry = await enter(before, HERA)
      await listed(entry, usual)
      await beats(before, entry, beaten)
    }
    const event = await createEvent('Testland', { date: PAST_SATURDAY })
    for (const rank of [1, 2, 3]) {
      await listed(await enter(event, HERA, { rank }), usual, await createCard(`Odd ${rank}`))
    }
    await run({ day: PAST_TUESDAY, slot: 'afternoon', publish: 'no' })

    const post = await postOf(PAST_TUESDAY, 'afternoon')
    assert.equal(post.kind, 'techs')
    const [cover] = post.slides as CardsSlide[]
    assert.deepEqual(
      cover.cards.map(({ name, figure }) => `${name}: ${figure}`),
      ['Odd 1: Nobody else', 'Odd 2: Nobody else', 'Odd 3: Nobody else']
    )
  })

  test('the deck to guess is named in the pictures and not in the caption', async ({ assert }) => {
    const event = await createEvent('Testland', { date: PAST_SATURDAY })
    const shared = await createCard('Shared')
    const clues: Card[] = []
    for (let index = 1; index <= 6; index += 1) clues.push(await createCard(`Clue Card ${index}`))
    const leaderCardId = await leaderOf('Hera', 'Heroism')
    for (let seat = 0; seat < 3; seat += 1) {
      const hinted = await enter(event, HERA)
      const other = await enter(event, { leader: HERA.leader, base: 'Security Complex' })
      await hinted.merge({ leaderCardId }).save()
      await other.merge({ leaderCardId }).save()
      await listed(hinted, shared, ...clues)
      await listed(other, shared)
      await beats(event, hinted, other)
    }
    await run({ day: PAST_SUNDAY, slot: 'midday', publish: 'no' })

    const post = await postOf(PAST_SUNDAY, 'midday')
    assert.equal(post.kind, 'quiz')
    const [question, answer] = post.slides as [CardsSlide, SpotlightSlide]
    assert.sameMembers(
      question.cards.map(({ name }) => name),
      clues.map(({ name }) => name)
    )
    assert.include(answer.deck.leader, 'Hera')
    assert.notInclude(post.caption, 'Hera')
  })

  test('the last day of the year counts it, whatever the weekday', async ({ assert }) => {
    const event = await createEvent('Testland', { date: '2018-06-02' })
    await beats(event, await enter(event, HERA, { rank: 1 }), await enter(event, THRAWN))
    await won('2017-06-03', HERA)
    await run({ day: '2018-12-31', slot: 'midday', publish: 'no' })

    const post = await postOf('2018-12-31', 'midday')
    assert.equal(post.kind, 'year')
    const [tally] = post.slides as TallySlide[]
    assert.deepEqual(
      tally.figures.map(({ value, label }) => `${value} ${label}`),
      ['1 matches', '2 players', '1 tournaments', '1 countries']
    )
    assert.include(post.caption, '/2018')
  })

  test('the state of the meta is told once a week, however little else there is', async ({
    assert,
  }) => {
    const event = await createEvent('Testland', { date: PAST_MONDAY })
    const beaten = await enter(event, THRAWN)
    for (const entry of await crowd(event, HERA, 100)) await beats(event, entry, beaten)
    for (const day of [PAST_WEDNESDAY, PAST_THURSDAY, PAST_FRIDAY]) {
      for (const slot of FEED_SLOTS) await run({ day, slot, publish: 'no' })
    }
    assert.lengthOf(await SocialPost.query().where({ kind: 'meta' }), 1)
  })

  test('the posts of a day are written together, and only once', async ({ assert }) => {
    const event = await createEvent('Testland', { date: SATURDAY, players: 40 })
    for (const rank of [1, 2, 3]) await enter(event, HERA, { rank })
    await perform(new PublishSocialPosts(), { day: MONDAY, publish: 'no' })
    const writtenOn = () => SocialPost.query().where({ day: MONDAY, place: 'feed' }).orderBy('id')
    const written = await writtenOn()
    assert.includeMembers(
      written.map((post) => `${post.slot} ${post.kind}`),
      ['midday podium', 'evening winners']
    )

    await perform(new PublishSocialPosts(), { day: MONDAY, publish: 'no' })
    const again = await writtenOn()
    assert.deepEqual(
      again.map(({ key }) => key),
      written.map(({ key }) => key)
    )
  })

  test('the cards are named in English, whatever the language of the site it is asked from', async ({
    client,
    assert,
  }) => {
    const entry = await won(SATURDAY, HERA)
    await entry.merge({ deckState: 'complete' }).save()
    const card = await createCard('Stubborn Ewok')
    await CardTranslation.create({ cardId: card.id, locale: 'it', name: 'Ewok Ostinato' })
    await lists(entry, card)

    const response = await client
      .post(`${SOCIAL}/posts`)
      .json({ day: TUESDAY, slot: 'evening' })
      .header('x-locale', 'it')
      .loginAs(await keeper())
    response.assertStatus(200)

    const slides = await slidesOf(TUESDAY)
    const list = slides.find((slide): slide is ListSlide => slide.kind === 'list')
    assert.deepEqual(
      list!.main.map(({ name }) => name),
      ['Stubborn Ewok']
    )
  })

  test('the pictures are open to who has the key, the page to who runs it', async ({
    client,
    assert,
  }) => {
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    const post = await postOf(SATURDAY)

    const slides = await client.get(`${SOCIAL}/slides/${post.key}`)
    slides.assertStatus(200)
    assert.lengthOf(dataOf<SocialSlide[]>(slides.body()), post.slides.length)
    const unknown = await client.get(`${SOCIAL}/slides/${'0'.repeat(32)}`)
    unknown.assertStatus(404)

    const stranger = await client.get(SOCIAL)
    stranger.assertStatus(401)
    const page = await client.get(SOCIAL).loginAs(await keeper())
    const [latest] = dataOf<SocialPage>(page.body()).days
    assert.equal(latest.day, SATURDAY)
    assert.include(FEED_KINDS, latest.posts[0].kind)
    assert.lengthOf(latest.posts[0].pictures, post.slides.length)
  })

  test('a post is reworded, skipped, and written again under another address', async ({
    client,
    assert,
  }) => {
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    const post = await postOf(SATURDAY)
    const user = await keeper()

    await client.put(`${SOCIAL}/posts/${post.id}`).json({ caption: 'Mine' }).loginAs(user)
    await client.put(`${SOCIAL}/posts/${post.id}`).json({ state: 'skipped' }).loginAs(user)
    await post.refresh()
    assert.equal(post.caption, 'Mine')
    assert.equal(post.state, 'skipped')
    assert.containsSubset(await run({ day: SATURDAY }), { published: 0 })

    const { key } = post
    await client.post(`${SOCIAL}/posts`).json({ day: SATURDAY, slot: 'evening' }).loginAs(user)
    await post.refresh()
    assert.notEqual(post.key, key)
    assert.equal(post.state, 'ready')
  })

  test('a day is written whole from the page, and again only for what is missing', async ({
    client,
    assert,
  }) => {
    const user = await keeper()
    const writeSaturday = async () => {
      const response = await client.post(`${SOCIAL}/posts`).json({ day: SATURDAY }).loginAs(user)
      response.assertStatus(200)
      return dataOf<SocialPage>(response.body()).days.find(({ day }) => day === SATURDAY)!
    }
    const championsOf = ({ stories }: SocialDay) =>
      stories.filter((story) => story.kind === 'champion')
    const winnersOf = ({ posts }: SocialDay) => posts.find((post) => post.kind === 'winners')!

    await won(SATURDAY, HERA)
    const written = await writeSaturday()
    assert.lengthOf(championsOf(written), 1)

    const post = winnersOf(written)
    await client.put(`${SOCIAL}/posts/${post.id}`).json({ caption: 'Mine' }).loginAs(user)
    await won(SATURDAY, THRAWN)
    const again = await writeSaturday()
    assert.equal(winnersOf(again).caption, 'Mine')
    assert.deepEqual(winnersOf(again).pictures, post.pictures)
    assert.lengthOf(championsOf(again), 2)
  })
})

test.group('Social stories', () => {
  test('everybody who won an event has one story, whatever the format', async ({ assert }) => {
    const small = await won(SATURDAY, HERA, 16, 'Eternal')
    const big = await won(SATURDAY, THRAWN, 80)
    await won(SATURDAY, UNPUBLISHED)
    await big.merge({ deckState: 'complete' }).save()
    await DeckCard.create({ entryId: big.id, name: 'Ghost Crew', quantity: 3, zone: 'main' })
    await tell({ day: SATURDAY })
    await tell({ day: SUNDAY })

    // The biggest first; nobody knows what the third one played, so there is nothing to draw.
    const stories = await storiesOf(SATURDAY)
    assert.deepEqual(
      stories.map((story) => story.slot),
      [`entry:${big.id}`, `entry:${small.id}`]
    )
    assert.lengthOf(await storiesOf(SUNDAY), 0)
    const [first, second] = stories.map((story) => story.slides[0] as StoryChampionSlide)
    assert.containsSubset(first.main, [{ name: 'Ghost Crew', quantity: 3 }])
    assert.lengthOf(second.main, 0)
    assert.containsSubset(second.figures, [{ value: 'Eternal' }])
  })

  test('a champion has one story, turned down or written for a later day', async ({ assert }) => {
    await won(SATURDAY, HERA)
    await tell({ day: SUNDAY })
    const [story] = await storiesOf(SUNDAY)
    await story.merge({ state: 'skipped' }).save()

    assert.containsSubset(await tell({ day: SUNDAY }), { written: 0 })
    assert.containsSubset(await tell({ day: SATURDAY }), { written: 0 })
  })

  test('today’s curiosities can be written early, and wait for their hour', async ({ assert }) => {
    const today = DateTime.utc().toISODate()
    await SocialPost.query().delete()
    for (const slot of CURIOSITY_SLOTS) {
      await SocialPost.create({
        day: DateTime.fromISO(today),
        slot,
        place: 'story',
        kind: 'price',
        state: 'ready',
        key: slot.padEnd(32, '0'),
        subjects: [],
        slides: [],
        caption: '',
      })
    }

    const { hour } = DateTime.now().setZone('Europe/Rome')
    const waiting = await inTransaction(() => new SocialManager().storiesToPublish(today))
    assert.deepEqual(
      waiting.map((story) => story.slot),
      CURIOSITY_SLOTS.filter((slot) => CURIOSITY_HOURS[slot] <= hour)
    )
  })

  test('one story opens each weekend, before its champions', async ({ assert }) => {
    await won(SATURDAY, HERA)
    await tell({ day: SATURDAY })
    await won(SUNDAY, THRAWN)
    await tell({ day: SUNDAY })

    const opened = await openings()
    assert.lengthOf(opened, 1)
    assert.containsSubset(opened[0].slides, [
      { kind: 'story-weekend', days: '2–3', month: 'March' },
    ])
    const [champion] = await storiesOf(SATURDAY)
    assert.isBelow(opened[0].id, champion.id)
  })

  test('a champion of the middle of the week opens no weekend', async ({ assert }) => {
    await won(TUESDAY, HERA)
    await tell({ day: TUESDAY })
    assert.lengthOf(await storiesOf(TUESDAY), 1)
    assert.lengthOf(await openings(), 0)
  })

  test('who alone beat the champion has a story, and so has who lost round one and won', async ({
    assert,
  }) => {
    const { champion, rival } = await comesBack(PAST_SATURDAY)
    await champion.load('player')
    await rival.load('player')
    for (const slot of CURIOSITY_SLOTS) await tell({ day: PAST_TUESDAY, slot })
    for (const slot of CURIOSITY_SLOTS) await tell({ day: PAST_WEDNESDAY, slot })

    const stories = await SocialPost.query().whereIn('kind', ['nemesis', 'comeback'])
    const facts = new Map(stories.map((story) => [story.kind, story.slides[0] as StoryFactSlide]))
    assert.equal(facts.get('nemesis')?.value, rival.player.name)
    assert.include(facts.get('nemesis')?.text, `beat ${champion.player.name}`)
    assert.include(facts.get('nemesis')?.note, 'finished 2nd. Round 1, 2-0')
    assert.equal(facts.get('comeback')?.value, '4-1')
  })

  test('two players who keep meeting have a story only while neither is ahead', async ({
    assert,
  }) => {
    const event = await createEvent('Testland', { date: PAST_SATURDAY })
    const [ann, bea, cam, dan] = await Promise.all([1, 2, 3, 4].map(() => enter(event, HERA)))
    await meets(event, ann, bea, { wins: 6, losses: 0 })
    await meets(event, cam, dan, { wins: 2, losses: 2 })
    for (const day of [PAST_TUESDAY, PAST_WEDNESDAY]) {
      for (const slot of CURIOSITY_SLOTS) await tell({ day, slot })
    }

    const stories = await SocialPost.query().where('kind', 'rivals')
    assert.deepEqual(
      stories.map((story) => (story.slides[0] as StoryNumberSlide).value),
      ['2-2']
    )
  })

  test('the curiosities of a day are about different things', async ({ assert }) => {
    const event = await createEvent('Testland', { date: SATURDAY, players: 32 })
    const champion = await enter(event, HERA, { rank: 1 })
    for (let round = 0; round < 6; round += 1) {
      await beats(event, champion, await enter(event, THRAWN))
    }
    for (const slot of ['morning', 'afternoon', 'night']) await tell({ day: TUESDAY, slot })
    await tell({ day: TUESDAY, slot: 'morning' })

    const stories = await storiesOf(TUESDAY)
    const kinds = stories.map((story) => story.kind)
    assert.includeMembers([...CURIOSITY_KINDS], kinds)
    assert.include(kinds, 'unbeaten')
    assert.lengthOf(new Set(kinds), kinds.length)
  })
})

test.group('Social publishing', (group) => {
  let instagram: ReturnType<typeof stubInstagram>

  group.each.setup(async () => {
    instagram = stubInstagram()
    await SocialAccount.query().delete()
    return () => instagram.restore()
  })

  test('without an account the post waits to be published by hand', async ({ assert }) => {
    await won(SATURDAY, HERA)
    assert.containsSubset(await run({ day: SATURDAY }), { published: 0 })
    const post = await postOf(SATURDAY)
    assert.equal(post.state, 'ready')
    assert.lengthOf(instagram.calls, 0)
  })

  test('the token is checked, kept encrypted, and never read back', async ({ client, assert }) => {
    const user = await keeper()
    const token = 'IGAA-a-token-long-enough'
    const response = await client.put(`${SOCIAL}/account`).json({ token }).loginAs(user)
    response.assertStatus(200)
    assert.equal(dataOf<SocialPage>(response.body()).account?.username, 'starflash')
    assert.notInclude(JSON.stringify(response.body()), token)

    const account = await SocialAccount.firstOrFail()
    assert.notInclude(account.token, token)
    assert.equal(encryption.decrypt(account.token), token)

    instagram.refuse('Invalid OAuth access token')
    const refused = await client.put(`${SOCIAL}/account`).json({ token }).loginAs(user)
    refused.assertStatus(422)
    await account.refresh()
    assert.equal(account.username, 'starflash')
  })

  test('a post goes out once, with every picture and its caption', async ({ client, assert }) => {
    await connect(client)
    await won(SATURDAY, HERA)
    assert.containsSubset(await run({ day: SATURDAY }), { published: 1 })

    const post = await postOf(SATURDAY)
    assert.equal(post.state, 'published')
    assert.equal(post.permalink, 'https://www.instagram.com/p/test/')
    const pictures = instagram.calls.filter((call) => call.body?.is_carousel_item)
    assert.lengthOf(pictures, post.slides.length)
    assert.isTrue(String(pictures[0].body!.image_url).endsWith(`/social/${post.key}/1.jpg`))
    assert.include(pictures[0].body!.alt_text, 'Hera Syndulla')
    const carousel = instagram.calls.find((call) => call.body?.media_type === 'CAROUSEL')
    assert.equal(carousel?.body?.caption, post.caption)

    assert.containsSubset(await run({ day: SATURDAY }), { published: 0 })
    assert.lengthOf(instagram.published(), 1)
  })

  test('a run that never heard it went out does not publish it twice', async ({
    client,
    assert,
  }) => {
    await connect(client)
    await won(SATURDAY, HERA)
    instagram.loseTheAnswer()
    await assert.rejects(() => run({ day: SATURDAY }))
    const post = await postOf(SATURDAY)
    assert.equal(post.state, 'failed')
    assert.isNotNull(post.error)

    await run({ day: SATURDAY })
    await post.refresh()
    assert.equal(post.state, 'published')
    assert.lengthOf(instagram.published(), 1)
  })

  test('stories go out as stories, and what Instagram refuses does not stop the others', async ({
    client,
    assert,
  }) => {
    await connect(client)
    await won(TUESDAY, HERA, 90)
    await won(TUESDAY, THRAWN, 40)
    instagram.refuseOnce('Media could not be fetched')
    await assert.rejects(() => tell({ day: TUESDAY }), 'Media could not be fetched')

    const [first, second] = await storiesOf(TUESDAY)
    assert.equal(first.state, 'failed')
    assert.equal(second.state, 'published')
    const story = instagram.calls.find((call) => call.body?.media_type === 'STORIES')
    assert.isTrue(String(story!.body!.image_url).endsWith(`/social/${first.key}/1.jpg`))
    assert.isUndefined(story!.body!.caption)
    assert.isUndefined(story!.body!.alt_text)

    // Tried again, only the one left behind goes out.
    assert.containsSubset(await tell({ day: TUESDAY }), { written: 0, published: 1 })
    assert.lengthOf(instagram.published(), 2)
  })

  test('a weekend that is over goes out in one go: its post, then its champions', async ({
    client,
    assert,
  }) => {
    await connect(client)
    await won(PAST_SATURDAY, HERA, 90)
    await won(PAST_SUNDAY, THRAWN, 40)
    // Written while nobody had connected an account: it lasts a day, so it stays at home.
    await tell({ day: PAST_SATURDAY, slot: 'morning' })

    const told = await fill({ dateFrom: PAST_SATURDAY, dateTo: PAST_SUNDAY })
    assert.containsSubset(told, { posts: 1, stories: 3, published: 4 })
    const kinds = await SocialPost.query()
      .where('state', 'published')
      .orderBy('publishedAt')
      .orderBy('id')
    assert.deepEqual(
      kinds.map((post) => post.kind),
      ['winners', 'weekend', 'champion', 'champion']
    )

    assert.containsSubset(await fill({ dateFrom: PAST_SATURDAY, dateTo: PAST_SUNDAY }), {
      published: 0,
    })
    assert.lengthOf(instagram.published(), 4)
  })

  test('only days that are over, and a week at most', async ({ assert }) => {
    const today = new Date().toISOString().slice(0, 10)
    await assert.rejects(() => fill({ dateFrom: today }), /days that are over/)
    await assert.rejects(
      () => fill({ dateFrom: PAST_MONDAY, dateTo: '2019-03-10' }),
      /Between one and 7 days/
    )
    await assert.rejects(() => fill({}), /Say which days/)
  })

  test('champions of days ago stay at home when an account is connected late', async ({
    client,
    assert,
  }) => {
    await won(SATURDAY, HERA)
    await tell({ day: SATURDAY })
    await connect(client)

    assert.containsSubset(await tell({ day: TUESDAY }), { written: 0, published: 0 })
    const [story] = await storiesOf(SATURDAY)
    assert.equal(story.state, 'ready')
  })

  test('one post is published by its id from the page', async ({ client, assert }) => {
    const user = await connect(client)
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    const post = await postOf(SATURDAY)
    const response = await client.post(`${SOCIAL}/posts/${post.id}/publish`).loginAs(user)
    response.assertStatus(200)

    await run({ posts: [post.id] })
    await post.refresh()
    assert.equal(post.state, 'published')
  })

  test('a whole day is published from the page: posts first, and nothing turned down', async ({
    client,
    assert,
  }) => {
    const user = await connect(client)
    await won(SATURDAY, HERA)
    await won(SATURDAY, THRAWN)
    const manager = new SocialManager()
    const stories = await inTransaction(() => manager.prepareChampions(SATURDAY))
    await stories.at(-1)!.merge({ state: 'skipped' }).save()
    const post = await inTransaction(() => manager.preparePost(SATURDAY, 'evening'))

    const waiting = await inTransaction(() => manager.waitingOn(SATURDAY))
    assert.deepEqual(waiting, [post!.id, ...stories.slice(0, -1).map((story) => story.id)])
    const response = await client
      .post(`${SOCIAL}/days/publish`)
      .json({ day: SATURDAY })
      .loginAs(user)
    response.assertStatus(200)

    assert.containsSubset(await run({ posts: waiting }), { published: waiting.length })
    assert.isEmpty(await inTransaction(() => manager.waitingOn(SATURDAY)))
  })
})

test.group('Social posts on Discord', (group) => {
  let discord: ReturnType<typeof stubDiscord>

  group.each.setup(async () => {
    discord = stubDiscord()
    await SocialAccount.query().delete()
    await SocialChannel.query().delete()
    return () => discord.restore()
  })

  test('the webhook is checked, kept encrypted, and never read back', async ({
    client,
    assert,
  }) => {
    const user = await keeper()
    const connected = await client.put(`${SOCIAL}/channel`).json({ webhook: WEBHOOK }).loginAs(user)
    connected.assertStatus(200)
    assert.deepEqual(dataOf<SocialPage>(connected.body()).channel, { name: 'Starflash posts' })
    assert.notInclude(JSON.stringify(connected.body()), WEBHOOK)
    const channel = await SocialChannel.firstOrFail()
    assert.equal(encryption.decrypt(channel.webhook), WEBHOOK)

    const elsewhere = 'https://example.org/api/webhooks/1/secret'
    const refused = await client.put(`${SOCIAL}/channel`).json({ webhook: elsewhere }).loginAs(user)
    refused.assertStatus(422)
    assert.isEmpty(discord.calls.filter((call) => call.url === elsewhere))
  })

  test('a post goes out there once, even without Instagram or after it', async ({ assert }) => {
    await channelOpen()
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    assert.lengthOf(discord.messages(), 0)
    const post = await postOf(SATURDAY)
    await post.merge({ state: 'published' }).save()

    assert.containsSubset(await run({ day: SATURDAY }), { discord: 1, published: 0 })
    assert.containsSubset(await run({ day: SATURDAY }), { discord: 0 })
    const [message] = discord.messages()
    assert.lengthOf(discord.messages(), 1)
    assert.include(message.content, 'Saturday’s winners')
    assert.notInclude(message.content, 'link in bio')
    assert.include(message.content, '/tournaments>)')
    // The last picture sends people to the profile, which on Discord is nowhere.
    assert.lengthOf(message.attachments, post.slides.length - 1)
    assert.deepEqual(message.allowed_mentions, { parse: [] })
  })

  test('a post turned down does not go out there either', async ({ assert }) => {
    await channelOpen()
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    const post = await postOf(SATURDAY)
    await post.merge({ state: 'skipped' }).save()
    assert.containsSubset(await run({ day: SATURDAY }), { discord: 0 })
  })

  test('champions share a message, ten at a time, without the cover of the weekend', async ({
    assert,
  }) => {
    await channelOpen()
    for (let index = 0; index < 12; index += 1) await won(SATURDAY, HERA)
    assert.containsSubset(await tell({ day: SATURDAY }), { discord: 12 })
    assert.deepEqual(
      discord.messages().map(({ attachments }) => attachments.length),
      [10, 2]
    )
    assert.include(discord.messages()[0].content, 'won the Planetary Qualifier')
  })

  test('what Discord refuses is said, and goes out at the next try', async ({ assert }) => {
    await channelOpen()
    await won(SATURDAY, HERA)
    discord.refuseOnce()
    await assert.rejects(() => run({ day: SATURDAY }), /Discord refused the message/)
    assert.containsSubset(await run({ day: SATURDAY }), { discord: 1 })
  })
})

const WEBHOOK = 'https://discord.com/api/webhooks/1234/a-secret_address'

const channelOpen = () =>
  SocialChannel.create({ name: 'Starflash posts', webhook: encryption.encrypt(WEBHOOK) })

type DiscordPayload = {
  content: string
  allowed_mentions: object
  attachments: { filename: string }[]
}

/** Discord, and the site it takes the pictures from. */
function stubDiscord() {
  const calls: { url: string; payload: DiscordPayload | null }[] = []
  const original = globalThis.fetch
  let isRefusing = false

  globalThis.fetch = (async (address: string, init: RequestInit = {}) => {
    const url = String(address)
    if (init.method !== 'POST') {
      calls.push({ url, payload: null })
      return url === WEBHOOK
        ? Response.json({ name: 'Starflash posts' })
        : new Response(new Blob(['picture'], { type: 'image/jpeg' }))
    }
    if (isRefusing) {
      isRefusing = false
      return Response.json({ message: 'Invalid Form Body' }, { status: 400 })
    }
    const body = init.body as FormData
    calls.push({ url, payload: JSON.parse(String(body.get('payload_json'))) })
    return Response.json({ id: '1' })
  }) as typeof fetch

  return {
    calls,
    messages: () => calls.flatMap(({ payload }) => (payload ? [payload] : [])),
    refuseOnce: () => (isRefusing = true),
    restore: () => {
      globalThis.fetch = original
    },
  }
}

/** Returns who connected it: a second keeper would ask for the same permission twice. */
async function connect(client: ApiClient) {
  const user = await keeper()
  await client.put(`${SOCIAL}/account`).json({ token: 'IGAA-a-token-long-enough' }).loginAs(user)
  return user
}

type Call = { url: string; body: Record<string, unknown> | null }

/** Instagram, as far as the service can tell: it takes whatever it is given. */
function stubInstagram() {
  const calls: Call[] = []
  const original = globalThis.fetch
  let refusal: string | null = null
  let isRefusedOnce = false
  let losesAnswer = false
  const out = new Set<unknown>()

  globalThis.fetch = (async (address: string, init: RequestInit = {}) => {
    const url = String(address)
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : null })
    if (refusal) {
      const message = refusal
      if (isRefusedOnce) refusal = null
      return Response.json({ error: { message } }, { status: 400 })
    }

    if (url.includes('/me?')) return Response.json({ user_id: '178', username: 'starflash' })
    if (url.includes('permalink')) {
      return Response.json({ permalink: 'https://www.instagram.com/p/test/' })
    }
    if (url.includes('status_code')) {
      const isOut = [...out].some((container) => url.includes(`/${container}?`))
      return Response.json({ status_code: isOut ? 'PUBLISHED' : 'FINISHED' })
    }
    if (url.endsWith('/media_publish')) {
      out.add(calls.at(-1)!.body!.creation_id)
      if (losesAnswer) throw new TypeError('fetch failed')
    }
    return Response.json({ id: String(calls.length) })
  }) as typeof fetch

  return {
    calls,
    published: () => calls.filter((call) => call.url.endsWith('/media_publish')),
    refuse: (message: string) => (refusal = message),
    refuseOnce: (message: string) => {
      refusal = message
      isRefusedOnce = true
    },
    loseTheAnswer: () => (losesAnswer = true),
    restore: () => {
      globalThis.fetch = original
    },
  }
}
