import User from '#models/user'
import Role from '#models/role'
import Permission from '#models/permission'

export async function createUserWithPermission(slug: string) {
  const user = await User.create({
    fullName: 'Rex Base',
    email: `${slug.replace(/\./g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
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
