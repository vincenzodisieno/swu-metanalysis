import { test } from '@japa/runner'
import User from '#models/user'
import Role from '#models/role'
import Permission from '#models/permission'

async function createUserWithPermission(slug: string) {
  const user = await User.create({
    fullName: 'Rex Base',
    email: `${slug.replace(/\./g, '-')}@example.com`,
    password: 'password123',
  })
  const permission = await Permission.firstOrCreate({ slug }, { name: slug, slug })
  const role = await Role.firstOrCreate(
    { slug: `${slug}-role` },
    { name: slug, slug: `${slug}-role` }
  )
  await role.related('permissions').attach([permission.id])
  await user.related('roles').attach([role.id])

  return user
}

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

  test('lists roles for a user with roles.manage', async ({ client }) => {
    const user = await createUserWithPermission('roles.manage')

    const response = await client.get('/api/v1/roles').loginAs(user)

    response.assertStatus(200)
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
})
