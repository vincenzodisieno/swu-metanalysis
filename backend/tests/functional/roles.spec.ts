import { test } from '@japa/runner'
import User from '#models/user'
import Permission from '#models/permission'
import { createUserWithPermission } from '#tests/functional/helpers'

test.group('Roles', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/roles')

    response.assertStatus(401)
  })

  test('requires the roles.manage permission', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-permission@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/roles').loginAs(user)

    response.assertStatus(403)
  })

  test('lists roles for a user with roles.manage', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client.get('/api/v1/roles').loginAs(user)

    response.assertStatus(200)
    const body = response.body() as unknown as { data: unknown[]; metadata: { total: number } }
    assert.isArray(body.data)
    assert.isNumber(body.metadata.total)
  })

  test('paginates with page/perPage query params', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client.get('/api/v1/roles?page=1&perPage=1').loginAs(user)

    response.assertStatus(200)
    const body = response.body() as unknown as {
      metadata: { perPage: number; currentPage: number }
    }
    assert.equal(body.metadata.perPage, 1)
    assert.equal(body.metadata.currentPage, 1)
  })

  test('creates, updates and deletes a role', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')

    const createResponse = await client
      .post('/api/v1/roles')
      .loginAs(user)
      .json({ name: 'Editor', slug: 'editor' })
    createResponse.assertStatus(200)
    const created = createResponse.body() as { data: { id: number } }
    const roleId = created.data.id

    const updateResponse = await client
      .put(`/api/v1/roles/${roleId}`)
      .loginAs(user)
      .json({ name: 'Senior Editor' })
    updateResponse.assertStatus(200)
    const updated = updateResponse.body() as { data: { name: string } }
    assert.equal(updated.data.name, 'Senior Editor')

    const deleteResponse = await client.delete(`/api/v1/roles/${roleId}`).loginAs(user)
    deleteResponse.assertStatus(200)

    const getResponse = await client.get(`/api/v1/roles/${roleId}`).loginAs(user)
    getResponse.assertStatus(404)
  })

  test('assigns permissions on create and replaces them on update', async ({ client, assert }) => {
    const user = await createUserWithPermission('roles.manage')
    const view = await Permission.firstOrCreate(
      { slug: 'posts.view' },
      { name: 'View posts', slug: 'posts.view' }
    )
    const edit = await Permission.firstOrCreate(
      { slug: 'posts.edit' },
      { name: 'Edit posts', slug: 'posts.edit' }
    )

    const createResponse = await client
      .post('/api/v1/roles')
      .loginAs(user)
      .json({ name: 'Editor', slug: 'editor-perms', permissionIds: [view.id] })
    createResponse.assertStatus(200)
    const created = createResponse.body() as { data: { id: number; permissions: { id: number }[] } }
    assert.deepEqual(
      created.data.permissions.map((permission) => permission.id),
      [view.id]
    )

    const updateResponse = await client
      .put(`/api/v1/roles/${created.data.id}`)
      .loginAs(user)
      .json({ permissionIds: [edit.id] })
    updateResponse.assertStatus(200)
    const updated = updateResponse.body() as { data: { permissions: { id: number }[] } }
    assert.deepEqual(
      updated.data.permissions.map((permission) => permission.id),
      [edit.id]
    )
  })

  test('rejects a non-existent permission id', async ({ client }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client
      .post('/api/v1/roles')
      .loginAs(user)
      .json({ name: 'Bad', slug: 'bad-role', permissionIds: [999999] })

    response.assertStatus(422)
  })

  test('rejects a non-numeric id as a validation error, not a DB error', async ({ client }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client.get('/api/v1/roles/not-a-number').loginAs(user)

    response.assertStatus(422)
  })

  test('rejects a non-numeric id on update as a validation error, not a DB error', async ({
    client,
  }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client
      .put('/api/v1/roles/not-a-number')
      .loginAs(user)
      .json({ slug: 'whatever' })

    response.assertStatus(422)
  })
})
