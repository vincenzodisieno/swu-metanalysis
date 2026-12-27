import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import encryption from '@adonisjs/core/services/encryption'
import FillSocialPage from '#jobs/fill_social_page'
import PublishSocialPosts from '#jobs/publish_social_posts'
import PublishSocialStories from '#jobs/publish_social_stories'
import type Card from '#models/card'
import CardTranslation from '#models/card_translation'
import DeckCard from '#models/deck_card'
import type Entry from '#models/entry'
import SocialAccount from '#models/social_account'
import SocialPost from '#models/social_post'
import { inTransaction } from '#managers/social/publisher'
import SocialManager, { type SocialDay, type SocialPage } from '#managers/social_manager'
import type {
  BarsSlide,
  FeedSlot,
  ListSlide,
  RowsSlide,
  SocialSlide,
  StoryChampionSlide,
  StripsSlide,
  WinnerSlide,
} from '#constants/social'
import {
  CAPTION_LIMIT,
  CURIOSITY_HOURS,
  CURIOSITY_KINDS,
  CURIOSITY_SLOTS,
  FEED_KINDS,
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
const PAST_THURSDAY = '2019-03-07'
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

const winnersIn = (slides: SocialSlide[]) =>
  slides.filter((slide): slide is WinnerSlide => slide.kind === 'winner')

test.group('Social posts', () => {
  test('Saturday tells who won so far, and Sunday has no post', async ({ assert }) => {
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })
    await won(SUNDAY, THRAWN)
    assert.containsSubset(await run({ day: SUNDAY, publish: 'no' }), { reason: 'nothing to say' })

    const saturday = await postOf(SATURDAY)
    const [first] = winnersIn(saturday.slides)
    assert.equal(first.deck.leader, 'Hera Syndulla')
    assert.equal(first.feat, 'won the Planetary Qualifier in Piccolo Town, PT, Testland')
    assert.include(saturday.caption, 'Saturday’s winners')
    assert.lengthOf(await SocialPost.query().where({ day: SUNDAY, place: 'feed' }), 0)
  })

  test('a winner of the middle of the week is not called Saturday’s', async ({ assert }) => {
    await won(FRIDAY, THRAWN)
    await won(SATURDAY, HERA)
    await run({ day: SATURDAY, publish: 'no' })

    const { caption } = await postOf(SATURDAY)
    assert.include(caption, 'The week’s winners')
    assert.notInclude(caption, 'Saturday')
  })

  test('the two posts of a day never have a subject in common', async ({ assert }) => {
    for (const { midday, evening } of SOCIAL_WEEK) {
      assert.isEmpty(midday.filter((kind) => evening.includes(kind)))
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

  test('both posts of a day are written together, and only once', async ({ assert }) => {
    const event = await createEvent('Testland', { date: SATURDAY, players: 40 })
    for (const rank of [1, 2, 3]) await enter(event, HERA, { rank })
    await perform(new PublishSocialPosts(), { day: MONDAY, publish: 'no' })
    const { key } = await postOf(MONDAY)
    await perform(new PublishSocialPosts(), { day: MONDAY, publish: 'no' })

    const posts = await SocialPost.query().where({ day: MONDAY, place: 'feed' }).orderBy('slot')
    assert.deepEqual(
      posts.map((post) => `${post.slot} ${post.kind}`),
      ['evening winners', 'midday podium']
    )
    assert.equal(posts[0].key, key)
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

    await won(SATURDAY, HERA)
    const written = await writeSaturday()
    assert.deepEqual(
      written.posts.map((post) => post.kind),
      ['winners']
    )
    assert.lengthOf(championsOf(written), 1)

    const [post] = written.posts
    await client.put(`${SOCIAL}/posts/${post.id}`).json({ caption: 'Mine' }).loginAs(user)
    await won(SATURDAY, THRAWN)
    const again = await writeSaturday()
    assert.equal(again.posts[0].caption, 'Mine')
    assert.deepEqual(again.posts[0].pictures, post.pictures)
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
