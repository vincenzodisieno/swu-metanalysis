import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import mail from '@adonisjs/mail/services/main'
import db from '@adonisjs/lucid/services/db'
import AlreadyHere from '#mails/already_here'
import InviteUser from '#mails/invite_user'
import VerifyEmail from '#mails/verify_email'
import PasswordResetToken from '#models/password_reset_token'
import User from '#models/user'
import PasswordResetManager from '#managers/password_reset_manager'
import transactionService from '#services/transaction_service'
import type { PasswordTokenType } from '#constants/auth'

/**
 * The manager reaches for the request's transaction and there is no request
 * here. Committed rather than rolled back, so the row is there when the HTTP
 * call below looks for it - the suite's own global transaction still throws it
 * away at the end.
 */
async function issueToken(user: User, type: PasswordTokenType) {
  const trx = await db.transaction()
  const issued = await transactionService.runWithTrx(trx, () =>
    new PasswordResetManager().issue(user, type)
  )
  await trx.commit()

  return issued
}

const signUp = (client: ApiClient, email: string, password: string) =>
  client
    .post('/api/v1/auth/signup')
    .json({ fullName: 'Rex Base', email, password, passwordConfirmation: password })

const logIn = (client: ApiClient, email: string, password: string) =>
  client.post('/api/v1/auth/login').json({ email, password })

test.group('Auth', () => {
  test('signup creates an unverified user and no session', async ({ client, assert }) => {
    const response = await client.post('/api/v1/auth/signup').json({
      fullName: 'Rex Base',
      email: 'signup@example.com',
      password: 'password123',
      passwordConfirmation: 'password123',
    })

    response.assertStatus(200)
    assert.notProperty(response.body(), 'data')

    const user = await User.findBy('email', 'signup@example.com')
    assert.isNotNull(user)
    assert.isNull(user!.emailVerifiedAt)
  })

  test('an address that is already here gets the same answer, and a mail', async ({
    client,
    assert,
    cleanup,
  }) => {
    const { mails } = mail.fake()
    cleanup(() => mail.restore())
    const member = await User.create({
      fullName: 'Already Here',
      email: 'already-here@example.com',
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })

    const known = await signUp(client, member.email, 'another-password')
    const unknown = await signUp(client, 'never-seen@example.com', 'another-password')
    known.assertStatus(200)
    assert.equal(known.status(), unknown.status())
    assert.deepEqual(known.body(), unknown.body())

    // Asked again in the same minute: one mail is enough, and the answer does not change.
    const again = await signUp(client, member.email, 'another-password')
    assert.deepEqual(again.body(), unknown.body())
    mails.assertSentCount(AlreadyHere, 1)
    mails.assertSent(AlreadyHere, ({ message }) => message.hasTo(member.email))
    mails.assertSentCount(VerifyEmail, 1)

    assert.lengthOf(await User.query().where('email', member.email), 1)
    const kept = await logIn(client, member.email, 'password123')
    kept.assertStatus(200)
  })

  test('nobody keeps an account under an address somebody else reads', async ({
    client,
    cleanup,
  }) => {
    const { mails } = mail.fake()
    cleanup(() => mail.restore())
    const address = 'read-by-its-owner@example.com'

    // Left there by a stranger an hour ago, and never confirmed.
    await signUp(client, address, 'strangers-password')
    await PasswordResetToken.query().update({ createdAt: DateTime.now().minus({ hours: 1 }) })
    await signUp(client, address, 'owners-password')

    let link = ''
    mails.assertSent(AlreadyHere, ({ message }) => {
      const { text } = message.toObject().message
      link = /reset-password\/([\w-]+)/.exec(String(text))?.[1] ?? ''
      return link !== ''
    })
    const opened = await client.post('/api/v1/auth/reset-password').json({
      token: link,
      password: 'chosen-from-the-mail',
      passwordConfirmation: 'chosen-from-the-mail',
    })
    opened.assertStatus(200)

    const stranger = await logIn(client, address, 'strangers-password')
    stranger.assertStatus(400)
    const owner = await logIn(client, address, 'chosen-from-the-mail')
    owner.assertStatus(200)
  })

  test('somebody invited who signs up instead is sent the invitation again', async ({
    client,
    cleanup,
  }) => {
    const { mails } = mail.fake()
    cleanup(() => mail.restore())
    const invited = await User.create({ fullName: null, email: 'invited@example.com' })

    const response = await signUp(client, invited.email, 'password123')
    response.assertStatus(200)
    mails.assertSent(InviteUser, ({ message }) => message.hasTo(invited.email))
  })

  test('signup fails when password confirmation does not match', async ({ client }) => {
    const response = await client.post('/api/v1/auth/signup').json({
      fullName: 'Rex Base',
      email: 'mismatch@example.com',
      password: 'password123',
      passwordConfirmation: 'somethingelse',
    })

    response.assertStatus(422)
  })

  test('login returns a token for valid credentials', async ({ client }) => {
    await User.create({
      fullName: 'Rex Base',
      email: 'login@example.com',
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })

    const response = await client.post('/api/v1/auth/login').json({
      email: 'login@example.com',
      password: 'password123',
    })

    response.assertStatus(200)
    response.assertBodyContains({ data: { user: { email: 'login@example.com' } } })
  })

  test('login fails for wrong credentials', async ({ client }) => {
    await User.create({
      fullName: 'Rex Base',
      email: 'wrongpass@example.com',
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })

    const response = await client.post('/api/v1/auth/login').json({
      email: 'wrongpass@example.com',
      password: 'not-the-password',
    })

    response.assertStatus(400)
  })

  test('login is refused until the address is confirmed', async ({ client }) => {
    await User.create({
      fullName: 'Rex Base',
      email: 'unverified@example.com',
      password: 'password123',
    })

    const response = await client.post('/api/v1/auth/login').json({
      email: 'unverified@example.com',
      password: 'password123',
    })

    response.assertStatus(403)
  })

  test('a confirmation link verifies the address and signs the user in', async ({
    client,
    assert,
  }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'confirm@example.com',
      password: 'password123',
    })
    const issued = await issueToken(user, 'verify')

    const response = await client.post('/api/v1/auth/verify-email').json({ token: issued.token })

    response.assertStatus(200)
    response.assertBodyContains({ data: { user: { email: 'confirm@example.com' } } })

    await user.refresh()
    assert.isNotNull(user.emailVerifiedAt)
  })

  test('a confirmation link cannot be spent twice', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'confirm-twice@example.com',
      password: 'password123',
    })
    const issued = await issueToken(user, 'verify')

    await client.post('/api/v1/auth/verify-email').json({ token: issued.token })
    const response = await client.post('/api/v1/auth/verify-email').json({ token: issued.token })

    response.assertStatus(400)
  })

  test('a reset link cannot be used as a confirmation link', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'reset-not-confirm@example.com',
      password: 'password123',
    })
    const issued = await issueToken(user, 'reset')

    const response = await client.post('/api/v1/auth/verify-email').json({ token: issued.token })

    response.assertStatus(400)
  })

  test('a confirmation link cannot set a password', async ({ client, assert }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'confirm-not-reset@example.com',
      password: 'password123',
    })
    const choosePassword = async (type: PasswordTokenType) => {
      const { token } = await issueToken(user, type)
      return client.post('/api/v1/auth/reset-password').json({
        token,
        password: 'another-password',
        passwordConfirmation: 'another-password',
      })
    }

    const refused = await choosePassword('verify')
    assert.notEqual(refused.status(), 200)
    await user.refresh()
    assert.isNull(user.emailVerifiedAt)

    for (const type of ['reset', 'invite'] as const) {
      const accepted = await choosePassword(type)
      accepted.assertStatus(200)
    }
  })

  test('no answer leaves a cookie nobody told the reader about', async ({ client, assert }) => {
    const reading = await client.get('/api/v1/tournaments/facets')
    const signingIn = await client
      .post('/api/v1/auth/login')
      .json({ email: 'nobody@example.com', password: 'password123' })

    for (const response of [reading, signingIn]) {
      assert.isUndefined(response.header('set-cookie'))
      // The shield worked beside the session, and has to go on without it.
      assert.equal(response.header('x-frame-options'), 'DENY')
      assert.equal(response.header('x-content-type-options'), 'nosniff')
    }
  })

  test('profile returns the authenticated user', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'profile@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/account/profile').loginAs(user)

    response.assertStatus(200)
    response.assertBodyContains({ data: { user: { email: 'profile@example.com' } } })
  })

  test('profile requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/account/profile')

    response.assertStatus(401)
  })

  test('logout invalidates the current token', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'logout@example.com',
      password: 'password123',
    })

    const response = await client.post('/api/v1/account/logout').loginAs(user)

    response.assertStatus(200)
  })
})
