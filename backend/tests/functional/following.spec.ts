import { test } from '@japa/runner'
import mail from '@adonisjs/mail/services/main'
import { DateTime } from 'luxon'
import Player from '#models/player'
import User from '#models/user'
import SendWeeklyDigest from '#jobs/send_weekly_digest'
import WeeklyDigest from '#mails/weekly_digest'
import VerifyEmail from '#mails/verify_email'
import type { FollowChoices, Following } from '#managers/following_manager'
import { encodeListQuery } from '#constants/list_query'
import { beats, createEvent, enter, HERA, THRAWN } from './small_field.js'

let seq = 0
const dataOf = <T>(body: unknown): T => (body as { data: T }).data

async function reader(extra: Partial<{ weeklyMailLocale: 'it' | 'en' }> = {}) {
  seq += 1
  return User.create({
    fullName: 'Follower',
    email: `follower-${Date.now()}-${seq}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
    ...extra,
  })
}

/** A country nobody plays in, so that only these events are read. */
const COUNTRY = 'Followland'
const here = encodeListQuery({
  filters: [{ field: 'country', operator: 'eq', value: COUNTRY }],
  sort: [],
})

/** One event in which the first player beats the second. */
async function playedEvent(date: string) {
  const event = await createEvent(COUNTRY, { date })
  const winner = await Player.create({ name: `Winner ${date} ${seq}` })
  const loser = await Player.create({ name: `Loser ${date} ${seq}` })
  const first = await enter(event, HERA, { rank: 1, player: winner })
  const second = await enter(event, THRAWN, { rank: 2, player: loser })
  await beats(event, first, second)
  return { winner, loser }
}

test.group('Following', () => {
  test('a session is needed', async ({ client }) => {
    const response = await client.get('/api/v1/following')
    response.assertStatus(401)
  })

  test('follows and stops following, once each', async ({ client, assert }) => {
    const user = await reader()
    const { winner } = await playedEvent('2026-06-06')
    const follow = (following: boolean) =>
      client.put('/api/v1/following/players').json({ playerId: winner.id, following }).loginAs(user)

    await follow(true)
    const twice = await follow(true)
    assert.deepEqual(dataOf<FollowChoices>(twice.body()).players, [winner.id])

    const stopped = await follow(false)
    assert.deepEqual(dataOf<FollowChoices>(stopped.body()).players, [])
  })

  test('shows my season, theirs and the decks', async ({ client, assert }) => {
    const user = await reader()
    const { winner, loser } = await playedEvent('2026-06-06')
    await client.put('/api/v1/following/me').json({ playerId: winner.id }).loginAs(user)
    await client
      .put('/api/v1/following/players')
      .json({ playerId: loser.id, following: true })
      .loginAs(user)
    await client
      .put('/api/v1/following/decks')
      .json({ ...HERA, following: true })
      .loginAs(user)

    const response = await client.get('/api/v1/following').qs({ q: here }).loginAs(user)
    response.assertStatus(200)
    const following = dataOf<Following>(response.body())

    assert.equal(following.me?.name, winner.name)
    assert.equal(following.me?.bestPlacement, 1)
    assert.containsSubset(following.me?.lastEvent, { placement: 1, wins: 1, ...HERA })
    assert.containsSubset(following.players, [{ id: loser.id, wins: 0, losses: 1 }])
    assert.lengthOf(following.players, 1)
    assert.containsSubset(following.decks, [{ ...HERA, figures: { entries: 1 } }])
  })

  test('nobody can be, or follow, a player who does not exist', async ({ client }) => {
    const user = await reader()
    const playerId = 2_000_000_000

    const claimed = await client.put('/api/v1/following/me').json({ playerId }).loginAs(user)
    claimed.assertStatus(404)
    const followed = await client
      .put('/api/v1/following/players')
      .json({ playerId, following: true })
      .loginAs(user)
    followed.assertStatus(404)
  })

  test('a deck nobody brought is still there, without figures', async ({ client, assert }) => {
    const user = await reader()
    await client
      .put('/api/v1/following/decks')
      .json({ leader: 'Nobody', base: 'Nowhere', following: true })
      .loginAs(user)

    const response = await client.get('/api/v1/following').qs({ q: here }).loginAs(user)
    assert.containsSubset(dataOf<Following>(response.body()).decks, [
      { leader: 'Nobody', figures: null },
    ])
  })
})

test.group('Weekly mail', (group) => {
  group.each.teardown(() => mail.restore())

  /** The job writes to whoever asked: nobody else in the database may be one of them. */
  async function onlyThese() {
    await User.query().update({ weekly_mail_locale: null })
  }

  /** Run as the worker would, without a queue. */
  async function runJob(week: string) {
    const job = new SendWeeklyDigest()
    Object.defineProperty(job, 'payload', { value: { week } })
    Object.defineProperty(job, 'context', { value: { jobId: `digest-${Date.now()}` } })
    return job.perform()
  }

  test('is off until it is asked for, in the language of the page', async ({ client, assert }) => {
    const user = await reader()
    const before = await client.get('/api/v1/following/choices').loginAs(user)
    assert.isFalse(dataOf<FollowChoices>(before.body()).weeklyMail)

    await client
      .put('/api/v1/following/weekly-mail')
      .header('x-locale', 'it')
      .json({ subscribed: true })
      .loginAs(user)
    await user.refresh()
    assert.equal(user.weeklyMailLocale, 'it')
  })

  test('writes once a week to whoever asked, and stops from the link', async ({
    client,
    assert,
  }) => {
    const { mails } = mail.fake()
    await onlyThese()
    const { winner } = await playedEvent('2026-06-06')
    const user = await reader({ weeklyMailLocale: 'it' })
    await client.put('/api/v1/following/me').json({ playerId: winner.id }).loginAs(user)

    await runJob('2026-06-06')
    await runJob('2026-06-06')
    mails.assertSentCount(WeeklyDigest, 1)

    const [digest] = mails.sent()
    const text = String(digest.message.toObject().message.text)
    assert.include(text, 'Il tuo weekend')
    assert.include(text, `${winner.name}: 1-0 nei match`)

    const token = decodeURIComponent(text.match(/\/it\/unsubscribe\/(\S+)/)![1])
    const response = await client.post('/api/v1/weekly-mail/unsubscribe').qs({ token })
    response.assertStatus(200)
    const unsubscribed = await User.findOrFail(user.id)
    assert.isNull(unsubscribed.weeklyMailLocale)
  })

  test('a made-up link stops nothing', async ({ client }) => {
    const response = await client.post('/api/v1/weekly-mail/unsubscribe').json({ token: 'nope' })
    response.assertStatus(404)
  })
})

test.group('Mail language', (group) => {
  group.each.teardown(() => mail.restore())

  for (const [locale, subject] of [
    ['en', 'Confirm your address'],
    ['it', 'Conferma il tuo indirizzo'],
  ] as const) {
    test(`signing up from the ${locale} pages is answered in ${locale}`, async ({ client }) => {
      const { mails } = mail.fake()
      await client
        .post('/api/v1/auth/signup')
        .header('x-locale', locale)
        .json({
          fullName: null,
          email: `language-${locale}-${Date.now()}@example.com`,
          password: 'password123',
          passwordConfirmation: 'password123',
        })

      mails.assertSent(VerifyEmail, ({ message }) => {
        return message.toObject().message.subject?.startsWith(subject) ?? false
      })
    })
  }
})
