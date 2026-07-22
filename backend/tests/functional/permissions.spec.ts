import { test } from '@japa/runner'
import User from '#models/user'
import { createUserWithPermission } from '#tests/functional/helpers'

test.group('Permissions', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/permissions')

    response.assertStatus(401)
  })

  test('requires the roles.manage permission', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-permission-perms@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/permissions').loginAs(user)

    response.assertStatus(403)
  })

  test('lists permissions for a user with roles.manage', async ({ client }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client.get('/api/v1/permissions').loginAs(user)

    response.assertStatus(200)
  })

  test('shows a single permission', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')

    const listResponse = await client.get('/api/v1/permissions').loginAs(user)
    listResponse.assertStatus(200)
    const list = listResponse.body() as { data: { id: number }[] }
    const permissionId = list.data[0].id

    const showResponse = await client.get(`/api/v1/permissions/${permissionId}`).loginAs(user)
    showResponse.assertStatus(200)
    const shown = showResponse.body() as { data: { id: number } }
    assert.equal(shown.data.id, permissionId)
  })

  test('does not expose write endpoints (permissions are code-defined)', async ({ client }) => {
    const user = await createUserWithPermission('roles.manage')

    const createResponse = await client
      .post('/api/v1/permissions')
      .loginAs(user)
      .json({ name: 'Publish posts', slug: 'posts.publish' })
    createResponse.assertStatus(404)

    const updateResponse = await client
      .put('/api/v1/permissions/1')
      .loginAs(user)
      .json({ name: 'Publish blog posts' })
    updateResponse.assertStatus(404)

    const deleteResponse = await client.delete('/api/v1/permissions/1').loginAs(user)
    deleteResponse.assertStatus(404)
  })
})
