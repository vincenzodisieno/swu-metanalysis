import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Feedback from '#models/feedback'
import User from '#models/user'
import type { PublicFeedback, ReceivedFeedback } from '#managers/feedback_manager'
import { PERMISSION_SLUGS } from '#constants/permissions'
import { createUserWithPermission } from './helpers.js'

const FEEDBACK = '/api/v1/feedback'
const dataOf = <T>(body: unknown): T => (body as { data: T }).data
let seq = 0

const reader = () =>
  User.create({
    fullName: 'Reader',
    email: `feedback-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })

const written = (message: string) => Feedback.findBy('message', message)

test.group('Feedback', () => {
  test('anybody may write, and nobody else reads it', async ({ client, assert }) => {
    const message = `The matrix is empty on my phone ${Date.now()}`
    const response = await client.post(FEEDBACK).json({ kind: 'bug', message, path: '/matchups' })
    response.assertStatus(201)

    const item = await written(message)
    assert.equal(item?.path, '/matchups')
    assert.equal(item?.state, 'new')

    const list = await client.get(FEEDBACK)
    assert.notInclude(JSON.stringify(list.body()), message)
    const received = await client.get(`${FEEDBACK}/received`)
    received.assertStatus(401)
  })

  test('a program that fills the hidden field is thanked and ignored', async ({
    client,
    assert,
  }) => {
    const message = `Buy my cards ${Date.now()}`
    const response = await client
      .post(FEEDBACK)
      .json({ kind: 'idea', message, website: 'https://example.com' })
    response.assertStatus(201)
    assert.isNull(await written(message))
  })

  test('is published by its title, and wanted once by each reader', async ({ client, assert }) => {
    const message = `Please add a dark matrix ${Date.now()}`
    await client.post(FEEDBACK).json({ kind: 'idea', message, contact: 'me@example.com' })
    const { id } = (await written(message))!

    const keeper = await createUserWithPermission(PERMISSION_SLUGS.FEEDBACK_MANAGE)
    const inbox = await client.get(`${FEEDBACK}/received`).loginAs(keeper)
    assert.containsSubset(dataOf<ReceivedFeedback[]>(inbox.body()), [
      { id, message, contact: 'me@example.com' },
    ])
    await client
      .put(`${FEEDBACK}/${id}`)
      .json({ state: 'planned', title: 'A dark matrix' })
      .loginAs(keeper)

    const user = await reader()
    const want = () => client.put(`${FEEDBACK}/${id}/vote`).json({ wanted: true }).loginAs(user)
    await want()
    const twice = await want()
    assert.containsSubset(dataOf<PublicFeedback[]>(twice.body()), [
      { id, title: 'A dark matrix', state: 'planned', votes: 1, wanted: true },
    ])

    const publicList = await client.get(FEEDBACK)
    assert.notInclude(JSON.stringify(publicList.body()), 'me@example.com')
    assert.containsSubset(dataOf<PublicFeedback[]>(publicList.body()), [
      { id, votes: 1, wanted: false },
    ])
  })

  test('answering needs the permission', async ({ client }) => {
    const response = await client
      .put(`${FEEDBACK}/1`)
      .json({ state: 'done', title: null })
      .loginAs(await reader())
    response.assertStatus(403)
  })
})
