import { test } from '@japa/runner'
import User from '#models/user'
import Role from '#models/role'
import { createUserWithPermission } from '#tests/functional/helpers'

test.group('Users', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/users')

    response.assertStatus(401)
  })

  test('requires users.view to list', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-permission-users@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/users').loginAs(user)

    response.assertStatus(403)
  })

  test('users.view is not enough to create a user', async ({ client }) => {
    const user = await createUserWithPermission('users.view')

    const response = await client.post('/api/v1/users').loginAs(user).json({
      fullName: 'New User',
      email: 'created-by-viewer@example.com',
      password: 'password123',
    })

    response.assertStatus(403)
  })

  test('users.view can list and get', async ({ client }) => {
    const user = await createUserWithPermission('users.view')

    const listResponse = await client.get('/api/v1/users').loginAs(user)
    listResponse.assertStatus(200)

    const getResponse = await client.get(`/api/v1/users/${user.id}`).loginAs(user)
    getResponse.assertStatus(200)
  })

  test('users.manage can create, update and delete', async ({ client, assert }) => {
    const user = await createUserWithPermission('users.manage')

    const createResponse = await client.post('/api/v1/users').loginAs(user).json({
      fullName: 'Managed User',
      email: 'managed-user@example.com',
      password: 'password123',
    })
    createResponse.assertStatus(200)
    const created = createResponse.body() as { data: { id: number } }
    const userId = created.data.id

    const updateResponse = await client
      .put(`/api/v1/users/${userId}`)
      .loginAs(user)
      .json({ fullName: 'Managed User Updated' })
    updateResponse.assertStatus(200)
    const updated = updateResponse.body() as { data: { fullName: string } }
    assert.equal(updated.data.fullName, 'Managed User Updated')

    const deleteResponse = await client.delete(`/api/v1/users/${userId}`).loginAs(user)
    deleteResponse.assertStatus(200)
  })

  test('assigns roles on create and replaces them on update', async ({ client, assert }) => {
    const user = await createUserWithPermission('users.manage')
    const editor = await Role.firstOrCreate({ slug: 'editor' }, { name: 'Editor', slug: 'editor' })
    const viewer = await Role.firstOrCreate({ slug: 'viewer' }, { name: 'Viewer', slug: 'viewer' })

    const createResponse = await client
      .post('/api/v1/users')
      .loginAs(user)
      .json({
        fullName: 'Roled User',
        email: 'roled-user@example.com',
        password: 'password123',
        roleIds: [editor.id],
      })
    createResponse.assertStatus(200)
    const created = createResponse.body() as { data: { id: number; roles: { id: number }[] } }
    assert.deepEqual(
      created.data.roles.map((role) => role.id),
      [editor.id]
    )

    const updateResponse = await client
      .put(`/api/v1/users/${created.data.id}`)
      .loginAs(user)
      .json({ roleIds: [viewer.id] })
    updateResponse.assertStatus(200)
    const updated = updateResponse.body() as { data: { roles: { id: number }[] } }
    assert.deepEqual(
      updated.data.roles.map((role) => role.id),
      [viewer.id]
    )
  })

  test('rejects a non-existent role id', async ({ client }) => {
    const user = await createUserWithPermission('users.manage')

    const response = await client
      .post('/api/v1/users')
      .loginAs(user)
      .json({
        fullName: 'Bad',
        email: 'bad-role-user@example.com',
        password: 'password123',
        roleIds: [999999],
      })

    response.assertStatus(422)
  })
})
