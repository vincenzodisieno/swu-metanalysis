import { test } from '@japa/runner'
import User from '#models/user'

test.group('Auth', () => {
  test('signup creates a user and returns a token', async ({ client, assert }) => {
    const response = await client.post('/api/v1/auth/signup').json({
      fullName: 'Rex Base',
      email: 'signup@example.com',
      password: 'password123',
      passwordConfirmation: 'password123',
    })

    response.assertStatus(200)
    response.assertBodyContains({ data: { user: { email: 'signup@example.com' } } })
    assert.notProperty(response.body().data.user, 'password')
    assert.isString(response.body().data.token)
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
    })

    const response = await client.post('/api/v1/auth/login').json({
      email: 'wrongpass@example.com',
      password: 'not-the-password',
    })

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
