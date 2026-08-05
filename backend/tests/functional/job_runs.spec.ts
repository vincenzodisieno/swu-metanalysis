import { test } from '@japa/runner'
import User from '#models/user'
import TestJob from '#tests/functional/test_job'
import { createUserWithPermission } from '#tests/functional/helpers'

test.group('Job runs', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/job-runs')

    response.assertStatus(401)
  })

  test('requires the jobs.view permission', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-permission-jobs@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/job-runs').loginAs(user)

    response.assertStatus(403)
  })

  test('lists and reads job runs for a user with jobs.view', async ({ client, assert }) => {
    const user = await createUserWithPermission('jobs.view')
    const { jobId } = await TestJob.dispatch({ message: 'test' }).with('sync').run()

    const listResponse = await client.get('/api/v1/job-runs').loginAs(user)
    listResponse.assertStatus(200)

    const listBody = listResponse.body() as { data: Array<{ id: number; jobId: string }> }
    const jobRun = listBody.data.find((run) => run.jobId === jobId)
    assert.isDefined(jobRun)

    const showResponse = await client.get(`/api/v1/job-runs/${jobRun!.id}`).loginAs(user)
    showResponse.assertStatus(200)
  })

  test('has no write routes', async ({ client }) => {
    const user = await createUserWithPermission('jobs.view')

    const response = await client.post('/api/v1/job-runs').loginAs(user).json({})

    response.assertStatus(404)
  })
})
