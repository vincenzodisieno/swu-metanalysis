import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import SignIn from '#models/sign_in'
import { GUEST_EMAIL } from '#constants/sign_ins'
import { createUserWithPermission } from './helpers.js'
import { PERMISSION_SLUGS } from '#constants/permissions'

let seq = 0

/** The seeder creates it in a real environment; the suite runs on a rollback. */
async function guestAccount() {
  const existing = await User.findBy('email', GUEST_EMAIL)
  if (existing) return existing

  return User.create({
    fullName: 'Ospite',
    email: GUEST_EMAIL,
    password: null,
    isGuest: true,
    emailVerifiedAt: DateTime.now(),
  })
}

test.group('Guest access', () => {
  test('anyone can come in without an account', async ({ client, assert }) => {
    await guestAccount()

    const response = await client.post('/api/v1/auth/guest')

    response.assertStatus(200)
    const session = response.body() as unknown as { data: { user: { isGuest: boolean } } }
    assert.isTrue(session.data.user.isGuest)
  })

  test('a guest may read', async ({ client }) => {
    const guest = await guestAccount()

    const response = await client.get('/api/v1/collection').loginAs(guest)

    response.assertStatus(200)
  })

  test('a guest may not write, and is told why', async ({ client, assert }) => {
    const guest = await guestAccount()

    const response = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: 1, locale: 'en', quantity: 1 })
      .loginAs(guest)

    response.assertStatus(403)
    const body = response.body() as unknown as { errors: { code: string }[] }
    assert.equal(body.errors[0].code, 'E_GUEST_READONLY')
  })

  test('a guest can still leave', async ({ client }) => {
    const guest = await guestAccount()

    const response = await client.post('/api/v1/account/logout').loginAs(guest)

    response.assertStatus(200)
  })

  test('an ordinary account is not held to the guest rule', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: `member-${Date.now()}-${seq++}@example.com`,
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })

    // Refused for the payload, not for the method: the rule did not stop it.
    const response = await client.post('/api/v1/collection').json({}).loginAs(user)

    response.assertStatus(422)
  })

  test('the guest account has no password to guess at', async ({ client }) => {
    const guest = await guestAccount()

    const response = await client
      .post('/api/v1/auth/login')
      .json({ email: guest.email, password: 'password123' })

    response.assertStatus(400)
  })
})

test.group('Sign-ins', () => {
  test('coming in as a guest is counted', async ({ client, assert }) => {
    await guestAccount()
    const before = await SignIn.query().where('kind', 'guest').count('* as total')
    const start = Number((before[0] as unknown as { $extras: { total: string } }).$extras.total)

    await client.post('/api/v1/auth/guest')

    const after = await SignIn.query().where('kind', 'guest').count('* as total')
    assert.equal(
      Number((after[0] as unknown as { $extras: { total: string } }).$extras.total),
      start + 1
    )
  })

  test('the count is closed to anyone who cannot see the membership', async ({ client }) => {
    const guest = await guestAccount()

    const response = await client.get('/api/v1/sign-ins').loginAs(guest)

    response.assertStatus(403)
  })

  test('it answers with a day-by-day count and no addresses', async ({ client, assert }) => {
    const admin = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
    await guestAccount()
    await client.post('/api/v1/auth/guest')

    const response = await client.get('/api/v1/sign-ins').loginAs(admin)

    response.assertStatus(200)
    const body = (
      response.body() as unknown as {
        data: { days: Record<string, unknown>[]; totals: { guest: number } }
      }
    ).data
    assert.isArray(body.days)
    assert.isAbove(body.totals.guest, 0)
    // Nothing personal is stored, so nothing personal can come back.
    assert.notProperty(body, 'addresses')
    if (body.days.length > 0) assert.notProperty(body.days[0], 'ip')
  })
})
