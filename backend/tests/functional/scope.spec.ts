import { test } from '@japa/runner'
import User from '#models/user'
import { encodeListQuery } from '#constants/list_query'

const makeUser = (email: string) =>
  User.create({ fullName: 'Rex Base', email, password: 'password123' })

test.group('Scope', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/account/scope')

    response.assertStatus(401)
  })

  test('is null until the user has set one', async ({ client }) => {
    const user = await makeUser('scope-unset@example.com')

    const response = await client.get('/api/v1/account/scope').loginAs(user)

    response.assertStatus(200)
    response.assertBody({ data: null })
  })

  test('stores the tournament scope and reads it back', async ({ client }) => {
    const user = await makeUser('scope-roundtrip@example.com')
    const q = encodeListQuery({
      filters: [
        { field: 'set', operator: 'eq', value: 'LAW' },
        { field: 'format', operator: 'eq', value: 'Premier' },
      ],
      sort: [],
    })

    const saved = await client.put('/api/v1/account/scope').json({ q }).loginAs(user)
    saved.assertStatus(200)

    const response = await client.get('/api/v1/account/scope').loginAs(user)
    response.assertStatus(200)
    response.assertBody({
      data: [
        { field: 'set', operator: 'eq', value: 'LAW' },
        { field: 'format', operator: 'eq', value: 'Premier' },
      ],
    })
  })

  test('drops fields that are not part of the tournament scope', async ({ client }) => {
    const user = await makeUser('scope-search@example.com')
    const q = encodeListQuery({
      filters: [
        { field: 'set', operator: 'eq', value: 'LAW' },
        { field: 'name', operator: 'contains', value: 'Vincenzo' },
        { field: 'placement', operator: 'eq', value: 8 },
      ],
      sort: [],
    })

    const response = await client.put('/api/v1/account/scope').json({ q }).loginAs(user)

    response.assertStatus(200)
    response.assertBody({ data: [{ field: 'set', operator: 'eq', value: 'LAW' }] })
  })

  test('keeps an empty scope apart from an unset one', async ({ client }) => {
    const user = await makeUser('scope-cleared@example.com')
    const q = encodeListQuery({ filters: [], sort: [] })

    await client.put('/api/v1/account/scope').json({ q }).loginAs(user)

    const response = await client.get('/api/v1/account/scope').loginAs(user)
    response.assertStatus(200)
    response.assertBody({ data: [] })
  })

  test('treats a malformed query as an empty scope rather than an error', async ({ client }) => {
    const user = await makeUser('scope-malformed@example.com')

    const response = await client.put('/api/v1/account/scope').json({ q: 'not json' }).loginAs(user)

    response.assertStatus(200)
    response.assertBody({ data: [] })
  })
})
