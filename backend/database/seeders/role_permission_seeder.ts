import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Role from '#models/role'
import Permission from '#models/permission'

const PERMISSIONS = [
  { name: 'View users', slug: 'users.view' },
  { name: 'Manage users', slug: 'users.manage' },
  { name: 'Manage roles', slug: 'roles.manage' },
  { name: 'View job runs', slug: 'jobs.view' },
]

export default class extends BaseSeeder {
  async run() {
    const permissions = await Permission.updateOrCreateMany(
      'slug',
      PERMISSIONS.map((permission) => permission)
    )

    const adminRole = await Role.updateOrCreate(
      { slug: 'admin' },
      { name: 'Administrator', slug: 'admin' }
    )

    await adminRole.related('permissions').sync(permissions.map((permission) => permission.id))
  }
}
