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

  test('creates, updates and deletes a permission', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')

    const createResponse = await client
      .post('/api/v1/permissions')
      .loginAs(user)
      .json({ name: 'Publish posts', slug: 'posts.publish' })
    createResponse.assertStatus(200)
    const created = createResponse.body() as { data: { id: number } }
    const permissionId = created.data.id

    const updateResponse = await client
      .put(`/api/v1/permissions/${permissionId}`)
      .loginAs(user)
      .json({ name: 'Publish blog posts' })
    updateResponse.assertStatus(200)
    const updated = updateResponse.body() as { data: { name: string } }
    assert.equal(updated.data.name, 'Publish blog posts')

    const deleteResponse = await client.delete(`/api/v1/permissions/${permissionId}`).loginAs(user)
    deleteResponse.assertStatus(200)

    const getResponse = await client.get(`/api/v1/permissions/${permissionId}`).loginAs(user)
    getResponse.assertStatus(404)
  })
})
