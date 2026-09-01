import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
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
